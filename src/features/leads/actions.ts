"use server";

import { revalidatePath } from "next/cache";
import { formatDate } from "@/lib/dates";
import { formatPhone, toE164 } from "@/lib/phone";
import {
  firstIssue,
  getActionContext,
  type ActionResult,
  type ActionResultWith,
} from "@/features/studio/auth";
import { sourceLabel, LEAD_STATUS_LABELS } from "./constants";
import { exportLeadRows, EXPORT_LIMIT } from "./queries";
import {
  createLeadSchema,
  leadFiltersSchema,
  leadFormSchema,
  leadIdSchema,
  statusChangeSchema,
  type LeadFilters,
  type LeadFormInput,
  type StatusChangeInput,
} from "./schemas";

const orNull = (v: string) => (v === "" ? null : v);

function toRow(v: LeadFormInput) {
  return {
    name: v.name,
    partner_name: orNull(v.partner_name),
    phone: toE164(v.phone),
    email: orNull(v.email),
    wedding_date: orNull(v.wedding_date),
    city: orNull(v.city),
    budget: v.budget,
    events_note: orNull(v.events_note),
    notes: orNull(v.notes),
    follow_up_on: orNull(v.follow_up_on),
  };
}

function revalidateLeads(id?: string) {
  revalidatePath("/app/enquiries");
  if (id) revalidatePath(`/app/enquiries/${id}`);
}

/** Returns the new id, and other leads with the same phone (a warning, not an error). */
export async function createLead(
  input: LeadFormInput,
): Promise<ActionResultWith<{ id: string; duplicateOf: { id: string; name: string } | null }>> {
  const parsed = createLeadSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  const row = toRow(parsed.data);
  const { data: existing } = await supabase
    .from("leads")
    .select("id, name")
    .eq("studio_id", studioId)
    .eq("phone", row.phone ?? "")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await supabase
    .from("leads")
    .insert({
      ...row,
      studio_id: studioId,
      source: parsed.data.source,
      // the original pasted chat is kept only for leads that came from one
      raw_message: parsed.data.source === "ai_paste" ? orNull((parsed.data.raw_message ?? "").trim()) : null,
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: "Couldn't save the enquiry. Please try again." };

  revalidateLeads();
  return { ok: true, data: { id: data.id, duplicateOf: existing ?? null } };
}

export async function updateLead(id: string, input: LeadFormInput): Promise<ActionResult> {
  const ids = leadIdSchema.safeParse({ id });
  const parsed = leadFormSchema.safeParse(input);
  if (!ids.success) return { ok: false, error: "Invalid enquiry." };
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  // Source is set when the lead is created; editing never changes it.
  const { data, error } = await supabase
    .from("leads")
    .update(toRow(parsed.data))
    .eq("id", id)
    .eq("studio_id", studioId)
    .select("id")
    .maybeSingle();
  if (error || !data) return { ok: false, error: "Couldn't save the enquiry. Please try again." };

  revalidateLeads(id);
  return { ok: true };
}

/** Any status → any status. Lost needs a reason (checked here and by the database). */
export async function changeLeadStatus(input: StatusChangeInput): Promise<ActionResult> {
  const parsed = statusChangeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;

  const { error } = await auth.ctx.supabase.rpc("set_lead_status", {
    p_lead_id: parsed.data.id,
    p_status: parsed.data.status,
    p_lost_reason: parsed.data.status === "lost" ? parsed.data.lost_reason : undefined,
  });
  if (error) {
    return {
      ok: false,
      error: error.code === "22023" ? "Add a reason for marking this lead lost." : "Couldn't change the status.",
    };
  }

  revalidateLeads(parsed.data.id);
  return { ok: true };
}

/**
 * Called when the WhatsApp intro is tapped: new → contacted only, logged in
 * lead_events. `changed` tells the UI whether to offer Undo.
 */
export async function markIntroSent(input: { id: string }): Promise<ActionResultWith<{ changed: boolean }>> {
  const parsed = leadIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid enquiry." };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;

  const { data, error } = await auth.ctx.supabase.rpc("set_lead_status", {
    p_lead_id: parsed.data.id,
    p_status: "contacted",
    p_note: "WhatsApp intro sent",
    p_only_from: "new",
  });
  if (error) return { ok: false, error: "Couldn't update the status." };

  if (data) revalidateLeads(parsed.data.id);
  return { ok: true, data: { changed: !!data } };
}

/** Undo for markIntroSent: contacted → new, only if nothing else changed it since. */
export async function undoIntroSent(input: { id: string }): Promise<ActionResult> {
  const parsed = leadIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid enquiry." };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;

  const { data, error } = await auth.ctx.supabase.rpc("set_lead_status", {
    p_lead_id: parsed.data.id,
    p_status: "new",
    p_note: "Undo: WhatsApp intro",
    p_only_from: "contacted",
  });
  if (error) return { ok: false, error: "Couldn't undo." };
  if (!data) return { ok: false, error: "The status was changed since, so there's nothing to undo." };

  revalidateLeads(parsed.data.id);
  return { ok: true };
}

/** CSV quoting: wrap every field, double inner quotes, and defuse spreadsheet formulas. */
function csvCell(value: string | number | null | undefined): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export async function exportLeadsCsv(
  filters: LeadFilters,
): Promise<ActionResultWith<{ csv: string; count: number; truncated: boolean }>> {
  const f = leadFiltersSchema.parse(filters);
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;

  let rows;
  try {
    rows = await exportLeadRows(auth.ctx.supabase, auth.ctx.studioId, f);
  } catch {
    return { ok: false, error: "Couldn't export. Please try again." };
  }

  const header = [
    "Received", "Name", "Partner", "Phone", "Email", "Wedding date", "City", "Budget",
    "Source", "Status", "Events", "Next follow-up", "Lost reason", "Notes",
  ];
  const lines = rows.map((r) =>
    [
      formatDate(r.created_at), r.name, r.partner_name, r.phone ? formatPhone(r.phone) : "", r.email,
      r.wedding_date ? formatDate(r.wedding_date) : "", r.city, r.budget, sourceLabel(r.source),
      LEAD_STATUS_LABELS[r.status], r.events_note, r.follow_up_on ? formatDate(r.follow_up_on) : "",
      r.lost_reason, r.notes,
    ]
      .map(csvCell)
      .join(","),
  );
  // BOM so Excel opens ₹ and Hindi names correctly
  const csv = "﻿" + [header.map(csvCell).join(","), ...lines].join("\r\n");
  return { ok: true, data: { csv, count: rows.length, truncated: rows.length >= EXPORT_LIMIT } };
}
