import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { todayIST } from "@/lib/dates";
import { paymentPlan, type PlannedPayment } from "../paymentPlan";

/** What the quote PDF shows: the couple's view (no line prices), plus studio contact details. */
export type QuotePdfData = {
  title: string;
  status: string;
  createdAt: string;
  validUntil: string | null;
  couple: string | null;
  studio: {
    name: string;
    city: string | null;
    address: string | null;
    whatsapp: string | null;
    email: string | null;
    gstin: string | null;
    logo: { data: Buffer; format: "png" | "jpg" } | null;
  };
  events: { name: string; date: string | null; start: string | null; end: string | null; place: string | null; crew: { role: string; qty: number }[] }[];
  deliverables: { name: string; spec: string | null }[];
  services: { name: string; qty: number }[];
  total: number;
  packagePrice: boolean;
  breakdown: { subtotal: number; discount: number; taxPercent: number; taxAmount: number } | null;
  plan: PlannedPayment[];
  notes: string | null;
  terms: string | null;
};

const num = (v: number | string | null) => Math.round(Number(v ?? 0));

/**
 * Only logos from our own public bucket are fetched (studios.logo_url is editable
 * by the studio, so anything else could point the server at an internal address).
 * PNG/JPEG only: the PDF renderer can't draw WebP, so those fall back to the name.
 */
async function loadLogo(url: string | null): Promise<QuotePdfData["studio"]["logo"]> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  if (!url || !base || !url.startsWith(`${base}/storage/v1/object/public/studio-assets/`)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000), redirect: "error" });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    const format = type.includes("png") ? "png" : type.includes("jpeg") || type.includes("jpg") ? "jpg" : null;
    if (!format) return null;
    const data = Buffer.from(await res.arrayBuffer());
    return data.length > 5 * 1024 * 1024 ? null : { data, format };
  } catch {
    return null;
  }
}

/** Reads through RLS as the signed-in owner/manager; null if the quote isn't in their studio. */
export async function getQuotePdfData(supabase: SupabaseClient<Database>, studioId: string, id: string): Promise<QuotePdfData | null> {
  const { data: q } = await supabase
    .from("quotes")
    .select("id, title, status, created_at, valid_until, subtotal, discount, tax_percent, tax_amount, total, total_override, notes, terms, leads(name, partner_name), clients(name, partner_name)")
    .eq("id", id)
    .eq("studio_id", studioId)
    .maybeSingle();
  if (!q) return null;

  const [studio, events, lines, split] = await Promise.all([
    supabase.from("studios").select("name, city, address, whatsapp, email, gstin, logo_url").eq("id", studioId).single(),
    supabase.from("quote_events").select("id, name, date, start_time, end_time, venue, city").eq("quote_id", id).eq("studio_id", studioId).order("sort_order"),
    supabase.from("quote_lines").select("quote_event_id, kind, description, spec, qty").eq("quote_id", id).eq("studio_id", studioId).order("sort_order"),
    supabase.from("payment_split_items").select("name, percent, anchor, offset_days").eq("studio_id", studioId).order("sort_order"),
  ]);
  if (!studio.data) return null;

  const allLines = lines.data ?? [];
  const person = q.clients ?? q.leads;
  const couple = person ? [person.name, person.partner_name].filter(Boolean).join(" & ") || null : null;
  const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);

  const evs = (events.data ?? []).map((e) => {
    const crew = new Map<string, number>();
    for (const l of allLines) {
      if (l.kind === "crew" && l.quote_event_id === e.id) crew.set(l.description, (crew.get(l.description) ?? 0) + Number(l.qty));
    }
    return {
      name: e.name,
      date: e.date,
      start: hhmm(e.start_time),
      end: hhmm(e.end_time),
      place: [e.venue, e.city].filter(Boolean).join(", ") || null,
      crew: [...crew].map(([role, qty]) => ({ role, qty })),
    };
  });

  const total = num(q.total);
  const packagePrice = q.total_override !== null;
  return {
    title: q.title,
    status: q.status,
    createdAt: q.created_at,
    validUntil: q.valid_until,
    couple,
    studio: {
      name: studio.data.name,
      city: studio.data.city,
      address: studio.data.address,
      whatsapp: studio.data.whatsapp,
      email: studio.data.email,
      gstin: studio.data.gstin,
      logo: await loadLogo(studio.data.logo_url),
    },
    events: evs,
    deliverables: allLines.filter((l) => l.kind === "deliverable").map((l) => ({ name: l.description, spec: l.spec })),
    services: allLines.filter((l) => l.kind === "service").map((l) => ({ name: l.description, qty: Number(l.qty) })),
    total,
    packagePrice,
    breakdown: packagePrice
      ? null
      : { subtotal: num(q.subtotal), discount: num(q.discount), taxPercent: Number(q.tax_percent), taxAmount: num(q.tax_amount) },
    plan: paymentPlan(
      total,
      (split.data ?? []).map((s) => ({ ...s, percent: Number(s.percent) })),
      evs.map((e) => e.date),
      todayIST(),
    ),
    notes: q.notes,
    terms: q.terms,
  };
}
