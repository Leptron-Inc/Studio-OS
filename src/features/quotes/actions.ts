"use server";

import { revalidatePath } from "next/cache";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { todayIST } from "@/lib/dates";
import { quoteUrl } from "@/lib/urls";
import { sendQuote as sendQuoteTemplate } from "@/lib/whatsapp";
import { firstIssue, getActionContext, type ActionResultWith } from "@/features/studio/auth";
import { QUOTE_VALID_DAYS } from "./constants";
import { emptyEvent } from "./fromPackage";
import { savePayload, totalsInput } from "./lines";
import { addDays } from "./paymentPlan";
import { quoteFormSchema, quoteIdSchema, type QuoteFormValues } from "./schemas";
import { computeQuoteTotals } from "./totals";

type Db = SupabaseClient<Database>;

function revalidateQuote(id: string, leadId: string | null) {
  revalidatePath(`/app/quotes/${id}`);
  revalidatePath("/app/enquiries");
  if (leadId) revalidatePath(`/app/enquiries/${leadId}`);
}

/** Database errors as sentences. 22023 messages from our RPCs are already written for people. */
function dbError(error: PostgrestError, fallback: string): string {
  if (error.code === "42501") return "You don't have permission to do that.";
  if (error.code === "22023" && error.message) return error.message.charAt(0).toUpperCase() + error.message.slice(1) + ".";
  return fallback;
}

/**
 * Validate the form, check catalog references, recompute totals here (the browser's
 * totals are never used) and save through save_quote(). Returns the saved total.
 */
async function persist(supabase: Db, studioId: string, id: string, input: QuoteFormValues) {
  const parsed = quoteFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: firstIssue(parsed.error) };
  const values = parsed.data;

  const [roles, services, types] = await Promise.all([
    supabase.from("crew_roles").select("id").eq("studio_id", studioId),
    supabase.from("services").select("id").eq("studio_id", studioId),
    supabase.from("deliverable_types").select("id").eq("studio_id", studioId),
  ]);
  const ids = (rows: { id: string }[] | null) => new Set((rows ?? []).map((r) => r.id));
  const roleIds = ids(roles.data);
  const serviceIds = ids(services.data);
  const typeIds = ids(types.data);
  const refsOk =
    values.events.every((e) => e.crew.every((c) => roleIds.has(c.role_id))) &&
    values.services.every((s) => serviceIds.has(s.service_id)) &&
    values.deliverables.every((d) => typeIds.has(d.deliverable_type_id));
  if (!refsOk) return { ok: false as const, error: "Something on this quote was deleted from Settings. Reload and try again." };

  const keys = values.events.map((e) => e.key);
  if (new Set(keys).size !== keys.length) return { ok: false as const, error: "Two events got mixed up. Reload and try again." };

  const totals = computeQuoteTotals(totalsInput(values));
  if (!totals.ok) return { ok: false as const, error: totals.error };

  const { error } = await supabase.rpc("save_quote", { p_quote_id: id, ...savePayload(values, totals.totals) });
  if (error) return { ok: false as const, error: dbError(error, "Couldn't save the quote. Please try again.") };
  return { ok: true as const, total: totals.totals.total };
}

async function quoteLead(supabase: Db, studioId: string, id: string) {
  const { data } = await supabase
    .from("quotes")
    .select("lead_id, leads(name, phone)")
    .eq("id", id)
    .eq("studio_id", studioId)
    .maybeSingle();
  return data;
}

/**
 * An untouched draft for this lead: still a draft, no lines, total 0 (the starting
 * Wedding event may be there). Create quote opens it instead of making another.
 */
async function emptyDraftFor(supabase: Db, studioId: string, leadId: string): Promise<string | null> {
  const { data: drafts } = await supabase
    .from("quotes")
    .select("id, quote_lines(count)")
    .eq("studio_id", studioId)
    .eq("lead_id", leadId)
    .eq("status", "draft")
    .eq("total", 0)
    .is("total_override", null)
    .order("created_at", { ascending: false });
  const empty = (drafts ?? []).find((d) => (d.quote_lines[0]?.count ?? 0) === 0);
  return empty?.id ?? null;
}

/**
 * New quote for a lead: "{Name} Wedding", valid 14 days, default terms, and a Wedding
 * event on the lead's date. If the lead already has an empty draft, returns that one.
 */
export async function createQuoteFromLead(
  input: { leadId: string },
): Promise<ActionResultWith<{ id: string; reused: boolean }>> {
  const leadId = quoteIdSchema.safeParse(input.leadId);
  if (!leadId.success) return { ok: false, error: "Invalid enquiry." };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  const [{ data: lead }, { data: studio }] = await Promise.all([
    supabase.from("leads").select("id, name, wedding_date, city").eq("id", leadId.data).eq("studio_id", studioId).maybeSingle(),
    supabase.from("studios").select("default_terms").eq("id", studioId).maybeSingle(),
  ]);
  if (!lead) return { ok: false, error: "That enquiry no longer exists." };

  const existing = await emptyDraftFor(supabase, studioId, lead.id);
  if (existing) return { ok: true, data: { id: existing, reused: true } };

  const { data: quote, error } = await supabase
    .from("quotes")
    .insert({
      studio_id: studioId,
      lead_id: lead.id,
      title: `${lead.name.trim()} Wedding`.slice(0, 120),
      valid_until: addDays(todayIST(), QUOTE_VALID_DAYS),
      terms: studio?.default_terms ?? null,
    })
    .select("id, title, valid_until, terms")
    .single();
  if (error || !quote) return { ok: false, error: "Couldn't create the quote. Please try again." };

  if (lead.wedding_date) {
    const wedding = { ...emptyEvent("Wedding", crypto.randomUUID()), date: lead.wedding_date, city: lead.city ?? "" };
    const saved = await persist(supabase, studioId, quote.id, {
      title: quote.title,
      valid_until: quote.valid_until ?? addDays(todayIST(), QUOTE_VALID_DAYS),
      events: [wedding],
      services: [],
      deliverables: [],
      discount: 0,
      tax_percent: 0,
      total_override: null,
      notes: "",
      terms: quote.terms ?? "",
    });
    // The quote exists either way; the event is a convenience.
    if (!saved.ok) console.error("createQuoteFromLead: starting event not saved", saved.error);
  }

  revalidateQuote(quote.id, lead.id);
  return { ok: true, data: { id: quote.id, reused: false } };
}

export async function saveQuoteDraft(id: string, input: QuoteFormValues): Promise<ActionResultWith<{ total: number }>> {
  const quoteId = quoteIdSchema.safeParse(id);
  if (!quoteId.success) return { ok: false, error: "Invalid quote." };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  const saved = await persist(supabase, studioId, quoteId.data, input);
  if (!saved.ok) return saved;

  const q = await quoteLead(supabase, studioId, quoteId.data);
  revalidateQuote(quoteId.data, q?.lead_id ?? null);
  return { ok: true, data: { total: saved.total } };
}

/** Save, then mark sent (send_quote checks events, total and expiry). Returns the link and a WhatsApp URL. */
export async function sendQuote(
  id: string,
  input: QuoteFormValues,
): Promise<ActionResultWith<{ quoteUrl: string; whatsappUrl: string | null; total: number }>> {
  const quoteId = quoteIdSchema.safeParse(id);
  if (!quoteId.success) return { ok: false, error: "Invalid quote." };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  const saved = await persist(supabase, studioId, quoteId.data, input);
  if (!saved.ok) return saved;

  const { data: token, error } = await supabase.rpc("send_quote", { p_quote_id: quoteId.data });
  if (error || !token) return { ok: false, error: error ? dbError(error, "Couldn't send the quote.") : "Couldn't send the quote." };

  const url = quoteUrl(token);
  const [q, { data: studio }] = await Promise.all([
    quoteLead(supabase, studioId, quoteId.data),
    supabase.from("studios").select("name").eq("id", studioId).maybeSingle(),
  ]);
  revalidateQuote(quoteId.data, q?.lead_id ?? null);
  if (!url) return { ok: false, error: "The quote is marked sent, but NEXT_PUBLIC_APP_URL isn't set, so there's no link to share." };

  const lead = q?.leads;
  const whatsappUrl = lead ? sendQuoteTemplate({ name: lead.name, phone: lead.phone }, { name: studio?.name ?? "" }, url) : null;
  return { ok: true, data: { quoteUrl: url, whatsappUrl, total: saved.total } };
}

/**
 * Client confirmed by phone: save any edits, then convert_quote_to_project()
 * (records manual + who, lead -> won, creates the project). Returns the project id.
 */
export async function markQuoteAccepted(
  id: string,
  input: QuoteFormValues | null,
): Promise<ActionResultWith<{ projectId: string }>> {
  const quoteId = quoteIdSchema.safeParse(id);
  if (!quoteId.success) return { ok: false, error: "Invalid quote." };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  if (input) {
    const saved = await persist(supabase, studioId, quoteId.data, input);
    if (!saved.ok) return saved;
  }

  const { data: projectId, error } = await supabase.rpc("convert_quote_to_project", { p_quote_id: quoteId.data });
  if (error || !projectId) {
    return { ok: false, error: error ? dbError(error, "Couldn't mark the quote accepted.") : "Couldn't mark the quote accepted." };
  }

  const q = await quoteLead(supabase, studioId, quoteId.data);
  revalidateQuote(quoteId.data, q?.lead_id ?? null);
  revalidatePath("/app/projects");
  return { ok: true, data: { projectId } };
}
