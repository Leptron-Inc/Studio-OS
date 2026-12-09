import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types.ts";
import { addDays, istStamp, minusMinutes, todayIST } from "./dates.ts";
import { DEMO_SLUG, DEMO_STUDIO_NAME, FRESH_STUDIO, LOGINS, type DemoRole } from "./demoConfig.ts";
import {
  CLIENT_REQUESTS, DELIVERABLE_PRICES, PORTAL_OFF, NO_UPI_STUDIO, NO_UPI_PROJECT, LEADS, MEMBERS, PACKAGES, PROJECTS, ROLE_RATES, SERVICE_PRICES,
  slotRate, splitInstalments, type Ev, type PayState, type ProjectSpec,
} from "./demoData.ts";
import { assertLocalCliArgs, assertLocalSupabase, loadLocalEnv, type LocalEnv } from "./localGuard.ts";

/**
 * Seeds ONE fake studio ("Demo Studio") into the LOCAL Supabase stack. Safe to run twice:
 * if the studio already exists it prints the logins and stops (nothing is duplicated).
 * Refuses to run unless the Supabase URL is 127.0.0.1 or localhost (see localGuard.ts).
 */

type Db = SupabaseClient<Database>;
type TableName = keyof Database["public"]["Tables"];
type Id = { id: string };
type Log = (line: string) => void;

async function ins(db: Db, table: TableName, rows: object[]): Promise<Id[]> {
  if (rows.length === 0) return [];
  const { data, error } = await db.from(table).insert(rows as never).select();
  if (error) throw new Error(`insert ${table}: ${error.message}`);
  return (data ?? []) as unknown as Id[];
}

async function upd(db: Db, table: TableName, values: object, match: Record<string, string>): Promise<void> {
  const { error } = await db.from(table).update(values as never).match(match);
  if (error) throw new Error(`update ${table}: ${error.message}`);
}

function assertOk(label: string, error: { message: string } | null): void {
  if (error) throw new Error(`${label}: ${error.message}`);
}

export function printLogins(log: Log, appUrl: string): void {
  log("\nDemo logins (LOCAL ONLY, fake accounts):");
  for (const [role, l] of Object.entries(LOGINS)) log(`  ${role.padEnd(8)} ${l.email}  /  ${l.password}  (${l.studioRole})`);
  log(`\nThe app signs in with Google only. To use these in a browser: npm run demo:login -- owner   (opens ${appUrl})`);
}

export async function seedDemo(env: LocalEnv, log: Log = console.log): Promise<{ seeded: boolean }> {
  assertLocalSupabase(env.NEXT_PUBLIC_SUPABASE_URL); // refuses before any connection is made
  const opts = { auth: { persistSession: false, autoRefreshToken: false } };
  const db = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, opts);

  const existing = await db.from("studios").select("id").eq("slug", DEMO_SLUG).maybeSingle();
  assertOk("check existing studio", existing.error);
  if (existing.data) {
    log(`Demo Studio already exists (${existing.data.id}). Nothing to do. Use "npm run demo:reset" for a fresh copy.`);
    return { seeded: false };
  }

  const today = todayIST();
  const D = (off: number) => addDays(today, off);

  // ---------- 1. logins -------------------------------------------------
  const userIds = {} as Record<DemoRole, string>;
  for (const [role, l] of Object.entries(LOGINS) as [DemoRole, (typeof LOGINS)[DemoRole]][]) {
    const created = await db.auth.admin.createUser({ email: l.email, password: l.password, email_confirm: true, user_metadata: { full_name: l.fullName } });
    if (created.error) {
      // a half-finished earlier run: reuse the account
      const list = await db.auth.admin.listUsers({ perPage: 200 });
      const found = list.data.users.find((u) => u.email === l.email);
      if (!found) throw new Error(`createUser ${l.email}: ${created.error.message}`);
      userIds[role] = found.id;
      await db.auth.admin.updateUserById(found.id, { password: l.password, email_confirm: true });
    } else {
      userIds[role] = created.data.user.id;
    }
  }
  log(`Created ${Object.keys(LOGINS).length} logins.`);

  // ---------- 2. studio, through the app's own RPC, as the owner ----------
  const anon = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, opts);
  const signIn = await anon.auth.signInWithPassword({ email: LOGINS.owner.email, password: LOGINS.owner.password });
  if (signIn.error || !signIn.data.session) throw new Error(`owner sign-in: ${signIn.error?.message}`);
  const asOwner = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    ...opts, global: { headers: { Authorization: `Bearer ${signIn.data.session.access_token}` } },
  });
  const created = await asOwner.rpc("create_studio", { p_name: DEMO_STUDIO_NAME, p_slug: DEMO_SLUG, p_whatsapp: "+12025550100", p_city: "Jaipur" });
  if (created.error || !created.data) throw new Error(`create_studio: ${created.error?.message}`);
  const studioId = created.data;
  await upd(db, "studios", {
    email: "hello@demo-studio.example.com", address: "1 Example Street, Demo Nagar", gstin: "00AAAAA0000A1Z0",
    upi_id: "demo.studio@example", upi_payee_name: DEMO_STUDIO_NAME, onboarding_completed: true, created_at: istStamp(D(-380)),
  }, { id: studioId });
  await ins(db, "studio_members", (["manager", "crew1", "crew2"] as const).map((r) => ({ studio_id: studioId, user_id: userIds[r], role: LOGINS[r].studioRole })));

  // An empty studio for the "fresh" login: nothing in it, so "Load demo wedding" is offered on its dashboard
  const freshIn = await anon.auth.signInWithPassword({ email: LOGINS.fresh.email, password: LOGINS.fresh.password });
  if (freshIn.error || !freshIn.data.session) throw new Error(`fresh sign-in: ${freshIn.error?.message}`);
  const asFresh = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    ...opts, global: { headers: { Authorization: `Bearer ${freshIn.data.session.access_token}` } },
  });
  const freshStudio = await asFresh.rpc("create_studio", { p_name: FRESH_STUDIO.name, p_slug: FRESH_STUDIO.slug, p_whatsapp: "+12025550101", p_city: "Pune" });
  if (freshStudio.error || !freshStudio.data) throw new Error(`create_studio (fresh): ${freshStudio.error?.message}`);
  await upd(db, "studios", { onboarding_completed: true }, { id: freshStudio.data });

  // ---------- 3. studio settings: rates, prices, packages -----------------
  const roles = (await db.from("crew_roles").select("id, name").eq("studio_id", studioId)).data ?? [];
  const roleId = (name: string) => roles.find((r) => r.name === name)?.id ?? (() => { throw new Error(`role ${name}`); })();
  for (const [name, r] of Object.entries(ROLE_RATES)) {
    const rid = roleId(name);
    const { error } = await db.from("crew_role_rates").update({ full_day_rate: r.full, half_day_rate: r.half }).eq("crew_role_id", rid).eq("studio_id", studioId);
    if (error) throw new Error(`crew_role_rates ${name}: ${error.message}`);
  }
  const services = (await db.from("services").select("id, name").eq("studio_id", studioId)).data ?? [];
  for (const [name, price] of Object.entries(SERVICE_PRICES)) await upd(db, "services", { price }, { studio_id: studioId, name });
  const dtypes = (await db.from("deliverable_types").select("id, name, default_spec, turnaround_days").eq("studio_id", studioId)).data ?? [];
  for (const [name, price] of Object.entries(DELIVERABLE_PRICES)) await upd(db, "deliverable_types", { price }, { studio_id: studioId, name });
  const serviceId = (n: string) => services.find((s) => s.name === n)?.id ?? "";
  const dtype = (n: string) => dtypes.find((d) => d.name === n) ?? (() => { throw new Error(`deliverable type ${n}`); })();
  await ins(db, "packages", PACKAGES.map((p, i) => ({
    studio_id: studioId, name: p.name, description: p.description, price: null, sort_order: i + 1,
    items: {
      events: p.events.map((e) => ({ name: e.name, crew: e.crew.map(([role, qty, day]) => ({ crew_role_id: roleId(role as string), qty, day })) })),
      services: p.services.map((n) => ({ service_id: serviceId(n), qty: 1 })),
      deliverables: p.deliverables.map((n) => ({ deliverable_type_id: dtype(n).id, spec: dtype(n).default_spec ?? "" })),
    },
  })));

  // ---------- 4. team -----------------------------------------------------
  const memberRows = await ins(db, "team_members", MEMBERS.map((m) => ({
    studio_id: studioId, name: m.name, phone: m.phone, role_title: m.title, member_type: m.type, default_crew_role_id: roleId(m.role),
    day_rate: m.dayRate, priority: m.priority, show_phone_to_client: m.type === "in_house", active: true, user_id: m.login ? userIds[m.login] : null,
  })));
  const memberId = Object.fromEntries(MEMBERS.map((m, i) => [m.name, memberRows[i].id])) as Record<string, string>;
  log(`Team: ${MEMBERS.length} members.`);

  // ---------- 5. clients, leads, quotes, projects -------------------------
  const clientRows = await ins(db, "clients", PROJECTS.map((p, i) => ({
    studio_id: studioId, name: p.client, partner_name: p.partner || null, phone: `+1202555${String(1000 + i * 7).padStart(4, "0")}`.slice(0, 12),
    email: `${p.client.split(" ")[0].toLowerCase()}.${p.client.split(" ")[1].toLowerCase()}@example.com`, city: p.city, created_at: istStamp(D(p.booked - 10)),
  })));
  const clientOf = Object.fromEntries(PROJECTS.map((p, i) => [p.key, clientRows[i].id])) as Record<string, string>;

  const leadRows = await ins(db, "leads", LEADS.map((l) => ({
    studio_id: studioId, client_id: l.project ? clientOf[l.project] : null, name: l.name, partner_name: l.partner, phone: l.phone, email: l.email, city: l.city,
    wedding_date: l.weddingOff === null ? null : D(l.weddingOff), budget: l.budget, source: l.source, status: l.status, events_note: l.eventsNote,
    raw_message: l.rawMessage ?? null, lost_reason: l.lostReason ?? null, follow_up_on: l.followUpOff === undefined ? null : D(l.followUpOff),
    notes: l.status === "lost" ? null : "Demo enquiry: fake data.", created_at: istStamp(D(-l.ageDays), "11:00:00"),
  })));
  const leadOfProject: Record<string, string> = {};
  LEADS.forEach((l, i) => { if (l.project) leadOfProject[l.project] = leadRows[i].id; });

  /** One quote with its events and lines. Crew lines come from the slots, so the quote matches the project. */
  async function makeQuote(o: {
    leadId: string | null; clientId: string | null; title: string; status: "draft" | "sent" | "accepted" | "changes_requested" | "expired";
    createdOff: number; events: Ev[]; price: number; viewed?: boolean; acceptedName?: string; services?: string[]; dels: string[];
  }): Promise<string> {
    const lines: { quote_event: number | null; kind: "crew" | "service" | "deliverable"; ref_id: string | null; description: string; unit_price: number; qty: number; day: string | null }[] = [];
    o.events.forEach((e, ei) => {
      const grouped = new Map<string, { role: string; day: "full" | "half"; qty: number }>();
      for (const sl of e.slots) {
        const k = `${sl.role}|${sl.day}`;
        grouped.set(k, { role: sl.role, day: sl.day, qty: (grouped.get(k)?.qty ?? 0) + 1 });
      }
      for (const g of grouped.values()) lines.push({ quote_event: ei, kind: "crew", ref_id: roleId(g.role), description: `${g.role} (${g.day === "half" ? "half day" : "full day"})`, unit_price: slotRate(g.role, g.day), qty: g.qty, day: g.day });
    });
    for (const n of o.services ?? []) lines.push({ quote_event: null, kind: "service", ref_id: serviceId(n), description: n, unit_price: SERVICE_PRICES[n] ?? 0, qty: 1, day: null });
    for (const n of o.dels) lines.push({ quote_event: null, kind: "deliverable", ref_id: dtype(n).id, description: n, unit_price: DELIVERABLE_PRICES[n] ?? 0, qty: 1, day: null });
    const subtotal = lines.reduce((t, l) => t + l.unit_price * l.qty, 0);
    const sentOff = o.createdOff + 1;
    const [q] = await ins(db, "quotes", [{
      studio_id: studioId, lead_id: o.leadId, client_id: o.clientId, status: o.status, title: o.title, subtotal, discount: 0, tax_percent: 0, tax_amount: 0,
      total: o.price, total_override: o.price, valid_until: D(o.createdOff + 30), notes: "Demo quote: fake data.", terms: "50% advance to confirm the date. Balance as per schedule.",
      sent_at: o.status === "draft" ? null : istStamp(D(sentOff), "10:00:00"),
      viewed_at: o.status === "draft" || (o.status === "sent" && !o.viewed) ? null : istStamp(D(sentOff), "15:30:00"),
      accepted_name: o.status === "accepted" ? o.acceptedName : null, accepted_at: o.status === "accepted" ? istStamp(D(sentOff + 1), "12:00:00") : null,
      accepted_via: o.status === "accepted" ? "client" : null,
      change_request: o.status === "changes_requested" ? "Can we swap the album for a second film? (demo)" : null,
      change_requested_at: o.status === "changes_requested" ? istStamp(D(sentOff + 1), "18:00:00") : null,
      created_at: istStamp(D(o.createdOff), "09:00:00"),
    }]);
    const qev = await ins(db, "quote_events", o.events.map((e, i) => ({
      studio_id: studioId, quote_id: q.id, name: e.name, date: D(e.off), start_time: e.start, end_time: e.end, venue: e.venue, city: e.city, sort_order: i,
    })));
    await ins(db, "quote_lines", lines.map((l, i) => ({
      studio_id: studioId, quote_id: q.id, quote_event_id: l.quote_event === null ? null : qev[l.quote_event].id, kind: l.kind, ref_id: l.ref_id,
      description: l.description, qty: l.qty, unit_price: l.unit_price, amount: l.qty * l.unit_price, sort_order: i, day: l.day,
    })));
    return q.id;
  }

  // quotes for the open enquiries (draft / sent / changes requested / expired)
  const sampleEvents = (city: string): Ev[] => PROJECTS[1].events.slice(0, 2).map((e) => ({ ...e, off: 120, city, venue: "Demo Venue" }));
  for (const [i, l] of LEADS.entries()) {
    if (!l.quote) continue;
    await makeQuote({
      leadId: leadRows[i].id, clientId: null, title: `${l.name} & ${l.partner} - wedding coverage`, createdOff: -Math.max(1, l.ageDays - 3),
      status: l.quote === "viewed" ? "sent" : l.quote, viewed: l.quote === "viewed", events: sampleEvents(l.city), price: l.budget ?? 350000, dels: ["Edited Photos", "Highlight Film"],
    });
  }

  // projects (and the accepted quote behind the "won" ones)
  const projectId: Record<string, string> = {};
  for (const p of PROJECTS) {
    const quoteId = p.quote
      ? await makeQuote({ leadId: leadOfProject[p.key], clientId: clientOf[p.key], title: `${p.name} - quote`, status: "accepted", createdOff: p.booked - 4, events: p.events, price: p.price, acceptedName: p.client, dels: p.dels, services: p.key === "p1" ? ["LED Screen"] : [] })
      : null;
    const [row] = await ins(db, "projects", [{
      studio_id: studioId, client_id: clientOf[p.key], quote_id: quoteId, lead_id: leadOfProject[p.key] ?? null, name: p.name, type: p.type, status: p.status, created_at: istStamp(D(p.booked), "12:00:00"),
    }]);
    projectId[p.key] = row.id;
    await ins(db, "project_private", [{ project_id: row.id, studio_id: studioId, total_amount: p.price, notes: p.status === "cancelled" ? "Cancelled by the client (demo). Advance kept." : "Demo project: fake data." }]);
  }
  log(`Clients ${PROJECTS.length}, enquiries ${LEADS.length}, projects ${PROJECTS.length}.`);

  // ---------- 6. events, crew slots, slot rates ---------------------------
  const slotsOf: Record<string, { id: string; member: string | null; role: string; label: string; rate: number; eventName: string; off: number }[]> = {};
  for (const p of PROJECTS) {
    const evRows = await ins(db, "events", p.events.map((e, i) => ({
      studio_id: studioId, project_id: projectId[p.key], name: e.name, date: D(e.off), start_time: e.start, end_time: e.end, venue: e.venue, city: e.city, sort_order: i,
    })));
    const slotInputs = p.events.flatMap((e, ei) => {
      const count = new Map<string, number>();
      const total = new Map<string, number>();
      e.slots.forEach((s) => total.set(s.role, (total.get(s.role) ?? 0) + 1));
      return e.slots.map((s) => {
        const n = (count.set(s.role, (count.get(s.role) ?? 0) + 1), count.get(s.role) as number);
        const label = (total.get(s.role) ?? 0) > 1 ? `${s.role} #${n}` : s.role;
        const confirmed = s.member !== null && (e.off <= 30);
        return { ev: evRows[ei].id, e, s, label, confirmed };
      });
    });
    const slotRows = await ins(db, "event_crew", slotInputs.map((x) => ({
      studio_id: studioId, event_id: x.ev, crew_role_id: roleId(x.s.role), team_member_id: x.s.member ? memberId[x.s.member] : null, slot_label: x.label, day_type: x.s.day,
      confirmed: x.confirmed, call_time: x.s.member ? minusMinutes(x.e.start, 30) : null, created_at: istStamp(D(p.booked + 1)),
    })));
    await ins(db, "event_crew_private", slotInputs.map((x, i) => ({ event_crew_id: slotRows[i].id, studio_id: studioId, rate: slotRate(x.s.role, x.s.day) })));
    slotsOf[p.key] = slotInputs.map((x, i) => ({ id: slotRows[i].id, member: x.s.member, role: x.s.role, label: x.label, rate: slotRate(x.s.role, x.s.day), eventName: x.e.name, off: x.e.off }));
  }
  await upd(db, "team_members", { active: false }, { id: memberId["Jay Retired"] }); // deactivated after his old assignment
  log("Events, crew slots and slot rates created.");

  // ---------- 6b. footage log ----------------------------------------------
  // The database creates one footage row per slot (trigger). Past events are recorded; on active projects
  // the most recent past event is still open, so progress is partial and the crew have something to do.
  let footageRecorded = 0;
  for (const p of PROJECTS) {
    const slots = (slotsOf[p.key] ?? []).filter((x) => x.member && x.off < 0);
    const latest = Math.max(...slots.map((x) => x.off), -Infinity);
    const open = p.status === "active";
    for (const [i, x] of slots.entries()) {
      if (open && x.off === latest) continue;
      await upd(db, "footage_logs", { recorded: true, storage_location: `SSD ${(i % 3) + 1}`, remark: i % 4 === 0 ? "2 cards (demo)" : null }, { event_crew_id: x.id });
      footageRecorded++;
    }
  }
  log(`Footage: ${footageRecorded} slots recorded, the latest event of each active project still open.`);

  // ---------- 7. payments, receipts (some voided) -------------------------
  const methods = ["upi", "bank", "upi", "cash", "cheque"] as const;
  let receiptNo = 0;
  async function pay(p: ProjectSpec, payId: string, key: string, off: number, amount: number, voidIt = false): Promise<void> {
    if (off > 0 || amount <= 0) return;
    const [r] = await ins(db, "payment_receipts", [{
      studio_id: studioId, payment_id: payId, amount, received_on: D(off), method: voidIt ? "cash" : methods[receiptNo++ % methods.length],
      reference: voidIt ? "ENTERED-IN-ERROR" : `DEMO-${p.key.toUpperCase()}-${String(receiptNo).padStart(3, "0")}`, idempotency_key: key,
      created_by: userIds.owner, created_at: istStamp(D(off), "10:30:00"),
    }]);
    if (voidIt) await upd(db, "payment_receipts", { voided_at: new Date().toISOString(), voided_by: userIds.owner, void_reason: "Entered against the wrong client (demo)" }, { id: r.id });
  }
  const plans: Record<PayState, (a: number, m: number, l: number) => [number, number, number]> = {
    none: () => [0, 0, 0], "adv-part": () => [100000, 0, 0], adv: (a) => [a, 0, 0], "adv+mid-part": (a, m) => [a, Math.round(m * 0.6), 0],
    "adv+mid": (a, m) => [a, m, 0], all: (a, m, l) => [a, m, l],
  };
  for (const p of PROJECTS) {
    const first = Math.min(...p.events.map((e) => e.off));
    const last = Math.max(...p.events.map((e) => e.off));
    const [a, m, l] = splitInstalments(p.price);
    const dues = [p.booked, first - 7, last + 45];
    const names = ["Advance (booking)", "Before first event", "On delivery"];
    const pays = await ins(db, "payments", [a, m, l].map((amt, i) => ({
      studio_id: studioId, project_id: projectId[p.key], name: names[i], percent: Math.round((amt / p.price) * 10000) / 100, amount: amt, due_date: D(dues[i]), sort_order: i + 1, created_at: istStamp(D(p.booked)),
    })));
    const [pa, pm, pl] = plans[p.pay](a, m, l);
    if (p.voidDemo) await pay(p, pays[0].id, `demo-${p.key}-void-1`, p.booked - 1, a, true);
    await pay(p, pays[0].id, `demo-${p.key}-adv-1`, p.booked, pa);
    await pay(p, pays[1].id, `demo-${p.key}-mid-1`, Math.min(Math.max(dues[1] - 2, p.booked), 0), pm);
    await pay(p, pays[2].id, `demo-${p.key}-last-1`, Math.min(dues[2] - 5, 0), pl);
    // a second, recent receipt keeps "this month" non-empty whichever day the seed runs
    const recent = -Math.min(Number(today.slice(8, 10)) - 1, 2);
    if (p.key === "p7") await pay(p, pays[1].id, "demo-p7-mid-2", recent, Math.round(m * 0.2));
    if (p.key === "p5") await pay(p, pays[0].id, "demo-p5-adv-2", recent, 50000);
  }
  log("Payment schedules and receipts created (including voided ones).");

  // The client page of one finished wedding is switched off, to show the "doesn't work" state
  await upd(db, "project_private", { portal_enabled: false }, { project_id: projectId[PORTAL_OFF] });

  // A second, separate studio with no UPI ID and one unpaid instalment, so the portal's
  // "Ask the studio for payment details" fallback can be viewed. It has no members: nobody signs in to it.
  const [plain] = await ins(db, "studios", [{ name: NO_UPI_STUDIO.name, slug: NO_UPI_STUDIO.slug, whatsapp: "+12025550199", city: "Pune", upi_id: null, upi_payee_name: null }]);
  const [plainClient] = await ins(db, "clients", [{ studio_id: plain.id, name: "Zara Nopay", partner_name: "Omar Nopay", city: "Pune" }]);
  const [plainProject] = await ins(db, "projects", [{ studio_id: plain.id, client_id: plainClient.id, name: NO_UPI_PROJECT, type: "wedding", status: "active" }]);
  await ins(db, "project_private", [{ project_id: plainProject.id, studio_id: plain.id, total_amount: 120000, notes: "Demo project: studio without a UPI ID." }]);
  await ins(db, "payments", [{ studio_id: plain.id, project_id: plainProject.id, name: "Advance", percent: 50, amount: 60000, due_date: D(7), sort_order: 1 }, { studio_id: plain.id, project_id: plainProject.id, name: "Final", percent: 50, amount: 60000, due_date: D(60), sort_order: 2 }]);
  await ins(db, "events", [{ studio_id: plain.id, project_id: plainProject.id, name: "Wedding", date: D(45), start_time: "09:00", end_time: "15:00", venue: "Sample Banquet", city: "Pune", sort_order: 0 }]);

  // ---------- 8. expenses -------------------------------------------------
  const expenseRows: object[] = [];
  for (const p of PROJECTS) for (const [category, amount, off, note] of p.expenses) if (off <= 0) expenseRows.push({ studio_id: studioId, project_id: projectId[p.key], category, amount, description: note, spent_on: D(off) });
  for (let k = 0; k < 12; k++) expenseRows.push({ studio_id: studioId, project_id: null, category: "rent", amount: 35000, description: "Studio rent (demo)", spent_on: D(-5 - 30 * k) });
  for (const off of [-20, -110, -200, -290]) expenseRows.push({ studio_id: studioId, project_id: null, category: "software", amount: 6500, description: "Editing software subscription (demo)", spent_on: D(off) });
  expenseRows.push(
    { studio_id: studioId, project_id: null, category: "equipment", amount: 82000, description: "New 24-70 lens (demo)", spent_on: D(-130) },
    { studio_id: studioId, project_id: null, category: "equipment", amount: 24000, description: "Memory cards and SSDs (demo)", spent_on: D(-45) },
    { studio_id: studioId, project_id: null, category: "other", amount: 12500, description: "Office repairs (demo)", spent_on: D(-75) },
    { studio_id: studioId, project_id: null, category: "food", amount: 4200, description: "Team lunch (demo)", spent_on: D(-15) },
  );
  await ins(db, "expenses", expenseRows);
  log(`Expenses: ${expenseRows.length}.`);

  // ---------- 9. crew payouts ---------------------------------------------
  const paidAt: { id: string; at: string }[] = [];
  for (const p of PROJECTS) {
    if (p.payouts === "none") continue;
    const slots = (slotsOf[p.key] ?? []).filter((x) => x.member && x.off <= 0);
    const rows = await ins(db, "crew_payouts", slots.map((x) => ({
      studio_id: studioId, project_id: projectId[p.key], team_member_id: memberId[x.member as string], event_crew_id: x.id, amount: x.rate,
      description: `${x.label} - ${x.eventName}`, created_at: istStamp(D(x.off + 1)),
    })));
    rows.forEach((r, i) => {
      const s = slots[i];
      if (p.payouts === "paid" || (p.payouts === "mixed" && s.off < -20)) paidAt.push({ id: r.id, at: istStamp(D(Math.min(s.off + 3, 0)), "16:00:00") });
    });
  }
  log(`Crew payouts created (${paidAt.length} marked paid).`);

  // ---------- 10. deliverables, requests ---------------------------------
  const editors = [memberId["Leela Testcase"], memberId["Gita Sample"]];
  const delRows: object[] = [];
  for (const p of PROJECTS) {
    const lastOff = Math.max(...p.events.map((e) => e.off));
    p.dels.forEach((n, i) => {
      const t = dtype(n);
      const due = p.delDue?.[n] ?? lastOff + (t.turnaround_days ?? 30);
      const status = p.delStatus?.[n] ?? (p.status === "completed" || p.status === "archived" ? "done" : "not_started");
      delRows.push({
        studio_id: studioId, project_id: projectId[p.key], deliverable_type_id: t.id, name: n, spec: t.default_spec, assigned_to: p.delAssign?.[n] ? memberId[p.delAssign[n]] : editors[i % 2], status, due_date: D(due),
        gallery_url: (status === "done" || status === "review") && (n === "Edited Photos" || n === "Highlight Film") ? `https://example.com/demo-gallery/${p.key}/${i}` : null,
        completed_at: status === "done" ? istStamp(D(Math.min(due - 2, 0))) : null, visible_to_client: !(p.delHidden ?? []).includes(n), sort_order: i,
      });
    });
  }
  await ins(db, "deliverables", delRows);
  await ins(db, "client_requests", CLIENT_REQUESTS.map((r) => ({
    studio_id: studioId, project_id: projectId[r.project], category: r.category, description: r.text, status: r.status, source: r.source,
    created_at: istStamp(D(-r.ageDays)), completed_at: r.status === "done" ? istStamp(D(-r.ageDays + 2)) : null, assigned_to: r.assignee ? memberId[r.assignee] : null,
  })));
  log(`Deliverables ${delRows.length}, client requests ${CLIENT_REQUESTS.length}.`);

  // ---------- 11. backdating that the triggers would overwrite -----------
  // Triggers stamp paid_at / created_at with now(). One local-only SQL pass sets the real dates.
  // `supabase db query` with no --remote flag always targets the local database.
  const sql = [
    "do $backdate$ begin",
    "  alter table public.crew_payouts disable trigger crew_payouts_guard;", // re-enabled below, same transaction
    ...(paidAt.length ? [`  update public.crew_payouts c set status = 'paid', paid_at = v.at::timestamptz from (values ${paidAt.map((x) => `('${x.id}'::uuid, '${x.at}')`).join(", ")}) as v(id, at) where c.id = v.id;`] : []),
    `  update public.lead_events e set created_at = l.created_at from public.leads l where e.lead_id = l.id and e.kind = 'created' and l.studio_id = '${studioId}';`,
    "  alter table public.crew_payouts enable trigger crew_payouts_guard;",
    "end $backdate$",
  ].join(" ");
  const fixed = runLocalSql(sql);
  if (!fixed.ok) {
    log(`Warning: could not backdate (${fixed.error}). Falling back: payouts are marked paid now.`);
    for (const x of paidAt) await upd(db, "crew_payouts", { status: "paid" }, { id: x.id });
  }

  log(`\nDone. ${DEMO_STUDIO_NAME} is ready (studio id ${studioId}).`);
  return { seeded: true };
}

/** Runs SQL on the LOCAL database through the Supabase CLI. Never passes --remote / --linked. */
export function runLocalSql(sql: string): { ok: true } | { ok: false; error: string } {
  const args = ["supabase", "db", "query", "-f"];
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "demo-sql-")), "backdate.sql");
  fs.writeFileSync(file, sql);
  assertLocalCliArgs(args);
  const r = spawnSync(`npx ${[...args, JSON.stringify(file)].join(" ")}`, { encoding: "utf8", shell: true, cwd: path.join(import.meta.dirname, "..") });
  fs.rmSync(path.dirname(file), { recursive: true, force: true });
  const out = `${r.stdout ?? ""}${r.stderr ?? ""}`;
  const failed = r.status !== 0 || out.includes('"_tag":"Error"');
  return failed ? { ok: false, error: (out.match(/"message":"([^"]*)"/)?.[1] ?? out).trim().slice(0, 300) } : { ok: true };
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const env = loadLocalEnv();
  seedDemo(env)
    .then(() => printLogins(console.log, "http://localhost:3200"))
    .catch((e: unknown) => {
      console.error(e instanceof Error ? e.message : e);
      process.exit(1);
    });
}
