import "server-only";
import { createClient } from "@/lib/supabase/server";
import { quoteUrl } from "@/lib/urls";
import { listPackages, listPaymentSplit } from "@/features/settings/queries";
import { requireRole } from "@/features/studio/queries";
import type { Catalog } from "@/features/settings/packagePricing";
import type { SplitItem } from "./paymentPlan";
import type { QuoteEventValues, QuoteFormValues } from "./schemas";

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : "");

/** Everything the builder needs. Null when the quote isn't in this studio. Owner/manager only. */
export async function getQuoteBuilder(id: string) {
  const { studio } = await requireRole(["owner", "manager"]);
  const supabase = await createClient();

  const { data: quote } = await supabase
    .from("quotes")
    .select(
      "id, lead_id, is_demo, status, title, valid_until, notes, terms, discount, tax_percent, total, total_override, public_token, sent_at, viewed_at, accepted_at, accepted_name, accepted_via, accepted_by, change_request, change_requested_at",
    )
    .eq("id", id)
    .eq("studio_id", studio.id)
    .maybeSingle();
  if (!quote) return null;

  const [events, lines, lead, roles, services, deliverables, packages, split, project, acceptedBy] = await Promise.all([
    supabase
      .from("quote_events")
      .select("id, name, date, start_time, end_time, venue, city")
      .eq("quote_id", id)
      .eq("studio_id", studio.id)
      .order("sort_order"),
    supabase
      .from("quote_lines")
      .select("quote_event_id, kind, ref_id, description, spec, qty, day, unit_price")
      .eq("quote_id", id)
      .eq("studio_id", studio.id)
      .order("sort_order"),
    quote.lead_id
      ? supabase
          .from("leads")
          .select("id, name, phone, status, wedding_date")
          .eq("id", quote.lead_id)
          .eq("studio_id", studio.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("crew_roles").select("id, name, full_day_rate, half_day_rate").eq("studio_id", studio.id).order("sort_order"),
    supabase.from("services").select("id, name, input_type, price").eq("studio_id", studio.id).order("sort_order"),
    supabase.from("deliverable_types").select("id, name, default_spec, price").eq("studio_id", studio.id).order("sort_order"),
    listPackages(),
    listPaymentSplit(),
    quote.status === "accepted"
      ? supabase.from("projects").select("id").eq("quote_id", id).eq("studio_id", studio.id).maybeSingle()
      : Promise.resolve({ data: null }),
    quote.accepted_by
      ? supabase.from("profiles").select("full_name, email").eq("id", quote.accepted_by).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const allLines = lines.data ?? [];
  const eventValues: QuoteEventValues[] = (events.data ?? []).map((e) => ({
    key: e.id,
    name: e.name,
    date: e.date ?? "",
    start_time: hhmm(e.start_time),
    end_time: hhmm(e.end_time),
    venue: e.venue ?? "",
    city: e.city ?? "",
    crew: allLines
      .filter((l) => l.kind === "crew" && l.quote_event_id === e.id && l.ref_id)
      .map((l) => ({
        role_id: l.ref_id as string,
        description: l.description,
        qty: Number(l.qty),
        day: l.day === "half" ? ("half" as const) : ("full" as const),
        unit_price: Number(l.unit_price),
      })),
  }));

  const values: QuoteFormValues = {
    title: quote.title,
    valid_until: quote.valid_until ?? "",
    events: eventValues,
    services: allLines
      .filter((l) => l.kind === "service" && l.ref_id)
      .map((l) => ({ service_id: l.ref_id as string, description: l.description, qty: Number(l.qty), unit_price: Number(l.unit_price) })),
    deliverables: allLines
      .filter((l) => l.kind === "deliverable" && l.ref_id)
      .map((l) => ({
        deliverable_type_id: l.ref_id as string,
        description: l.description,
        spec: l.spec ?? "",
        unit_price: Number(l.unit_price),
      })),
    discount: Number(quote.discount),
    tax_percent: Number(quote.tax_percent),
    total_override: quote.total_override === null ? null : Number(quote.total_override),
    notes: quote.notes ?? "",
    terms: quote.terms ?? "",
  };

  const catalog: Catalog = {
    roles: (roles.data ?? []).map((r) => ({ ...r, full_day_rate: Number(r.full_day_rate), half_day_rate: Number(r.half_day_rate) })),
    services: (services.data ?? []).map((s) => ({ ...s, price: Number(s.price) })),
    deliverables: (deliverables.data ?? []).map((d) => ({ ...d, price: Number(d.price) })),
  };

  return {
    quote: {
      id: quote.id,
      status: quote.status,
      savedTotal: Number(quote.total),
      sentAt: quote.sent_at,
      viewedAt: quote.viewed_at,
      validUntil: quote.valid_until,
      acceptedAt: quote.accepted_at,
      acceptedName: quote.accepted_name,
      acceptedVia: quote.accepted_via,
      acceptedBy: acceptedBy.data ? (acceptedBy.data.full_name ?? acceptedBy.data.email ?? "Someone") : null,
      changeRequest: quote.change_request,
      changeRequestedAt: quote.change_requested_at,
      // the demo quote's public link is switched off in the database, so no link is offered
      url: quote.is_demo ? null : quoteUrl(quote.public_token),
    },
    values,
    lead: lead.data,
    studioName: studio.name,
    catalog,
    packages: packages.map((p) => ({ id: p.id, name: p.name, price: p.price === null ? null : Number(p.price), items: p.items })),
    split: split.map((s): SplitItem => ({ name: s.name, percent: Number(s.percent), anchor: s.anchor, offset_days: s.offset_days })),
    projectId: project.data?.id ?? null,
  };
}
export type QuoteBuilderData = NonNullable<Awaited<ReturnType<typeof getQuoteBuilder>>>;

