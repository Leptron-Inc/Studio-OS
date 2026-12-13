import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { expect, test, type Browser, type BrowserContext } from "@playwright/test";
import type { Database } from "../src/lib/database.types";
import { loadTestEnv } from "./env";
import { localAdmin } from "./supabase";

/**
 * Day 14 step 4: crew read access is limited by RLS (own rows only), not by a query filter.
 * Real password sign-ins through @supabase/ssr (the cookies the app reads) on the LOCAL stack only; the
 * service-role admin is used for fixtures only. A throwaway studio keeps this spec away from the other specs' data.
 *   Studio: owner, manager, crew C1 / C2 / C3 (each linked to a team member), C4 (login not linked to a team member).
 *   P1 Alpha Wedding: E1 Haldi (C1 + C2), E2 Sangeet (C2 only).  P2 Beta Reception: E3 (C3 only) + a deliverable for C1.
 *   P3 Gamma Engagement: E4 (C1, same day as E1 -> a clash for C1) and E5 (C2, same day as E2).
 */
const env = loadTestEnv();
const admin = localAdmin();
const password = "crew-access-e2e-pw-1";
const run = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const email = (n: string) => `crew-access-${n}-${run}@example.test`;
const userIds: string[] = [];
let studioId = "";
const ids: Record<string, string> = {};
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

async function login(name: string) {
  const jar = new Map<string, string>();
  const ssr = createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => [...jar].map(([n, value]) => ({ name: n, value })), setAll: (l) => l.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) },
  });
  const { data, error } = await ssr.auth.signInWithPassword({ email: email(name), password });
  if (error || !data.session) throw new Error(`login ${name}: ${error?.message}`);
  return { token: data.session.access_token, jar };
}
async function context(browser: Browser, name: string): Promise<BrowserContext> {
  const { jar } = await login(name);
  return browser.newContext({
    storageState: { cookies: [...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" as const })), origins: [] },
  });
}
/** Direct PostgREST read with that user's token: what a crew member could do with the public anon key from a console. */
async function rest(token: string, path: string) {
  const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` } });
  return { status: res.status, body: (await res.json().catch(() => null)) as unknown };
}
const mustId = (label: string, r: { error: { message: string } | null; data: { id: string } | null }): string => {
  if (r.error || !r.data) throw new Error(`${label}: ${r.error?.message ?? "no row"}`);
  return r.data.id;
};
const must = <T>(label: string, r: { error: { message: string } | null; data?: T | null }): NonNullable<T> => {
  if (r.error) throw new Error(`${label}: ${r.error.message}`);
  return r.data as NonNullable<T>;
};

test.beforeAll(async () => {
  for (const n of ["owner", "manager", "c1", "c2", "c3", "c4"]) {
    const u = await admin.auth.admin.createUser({ email: email(n), password, email_confirm: true, user_metadata: { full_name: `Access ${n}` } });
    if (u.error || !u.data.user) throw new Error(`user ${n}: ${u.error?.message}`);
    ids[n] = u.data.user.id;
    userIds.push(u.data.user.id);
  }
  const owner = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${(await login("owner")).token}` } },
  });
  studioId = must("studio", await owner.rpc("create_studio", { p_name: "Crew Access Studio", p_slug: `crew-access-${run}`, p_whatsapp: "+919820012345", p_city: "Pune" }));
  must("members", await admin.from("studio_members").insert(["manager", "c1", "c2", "c3", "c4"].map((n) => ({ studio_id: studioId, user_id: ids[n], role: n === "manager" ? ("manager" as const) : ("crew" as const) }))));
  const tm = async (n: string, name: string, title: string, phone: string, rate: number) =>
    mustId(`tm ${n}`, await admin.from("team_members").insert({ studio_id: studioId, user_id: ids[n], name, role_title: title, phone, day_rate: rate, member_type: "in_house" }).select("id").single());
  ids.t1 = await tm("c1", "Crew One", "Lead Candid", "+919811100001", 5001);
  ids.t2 = await tm("c2", "Crew Two", "Videographer", "+919811100002", 6002);
  ids.t3 = await tm("c3", "Crew Three", "Drone Pilot", "+919811100003", 7003);
  const project = async (name: string) => mustId(`project ${name}`, await admin.from("projects").insert({ studio_id: studioId, name }).select("id").single());
  const event = async (project_id: string, name: string, date: string) => mustId(`event ${name}`, await admin.from("events").insert({ studio_id: studioId, project_id, name, date }).select("id").single());
  ids.p1 = await project("Alpha Wedding");
  ids.p2 = await project("Beta Reception");
  ids.p3 = await project("Gamma Engagement");
  const d1 = day(20), d2 = day(21);
  ids.e1 = await event(ids.p1, "Alpha Haldi", d1);
  ids.e2 = await event(ids.p1, "Alpha Sangeet", d2);
  ids.e3 = await event(ids.p2, "Beta Reception Night", d2);
  ids.e4 = await event(ids.p3, "Gamma Roka", d1);
  ids.e5 = await event(ids.p3, "Gamma Dinner", d2);
  const slot = async (event_id: string, team_member_id: string, slot_label: string) =>
    mustId(`slot ${slot_label}`, await admin.from("event_crew").insert({ studio_id: studioId, event_id, team_member_id, slot_label }).select("id").single());
  ids.s1 = await slot(ids.e1, ids.t1, "Candid Lead");
  ids.s2 = await slot(ids.e1, ids.t2, "Video Lead");
  await slot(ids.e2, ids.t2, "Video Lead");
  ids.s3 = await slot(ids.e3, ids.t3, "Drone");
  await slot(ids.e4, ids.t1, "Candid Lead");
  await slot(ids.e5, ids.t2, "Video Lead");
  must("rates", await admin.from("event_crew_private").insert([{ event_crew_id: ids.s1, studio_id: studioId, rate: 4001 }, { event_crew_id: ids.s2, studio_id: studioId, rate: 4002 }]));
  must("deliverable", await admin.from("deliverables").insert({ studio_id: studioId, project_id: ids.p2, name: "Teaser for Crew One", assigned_to: ids.t1 }));
  must("payment", await admin.from("payments").insert({ studio_id: studioId, project_id: ids.p1, name: "Advance", amount: 91234 }));
  ids.lead = mustId("lead", await admin.from("leads").insert({ studio_id: studioId, name: "Leaky Lead Name", phone: "+919811199999" }).select("id").single());
  ids.quote = mustId("quote", await admin.from("quotes").insert({ studio_id: studioId, title: "Leaky Quote Title" }).select("id").single());
});

test.afterAll(async () => {
  if (studioId) await admin.from("studios").delete().eq("id", studioId);
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});

const MONEY = /₹|\bINR\b|5001|6002|7003|4001|4002|91,?234/;
const PHONES = /9811100001|9811100002|9811100003/;

test("crew C1: every crew page works and shows only their own events and projects", async ({ browser }) => {
  const ctx = await context(browser, "c1");
  const page = await ctx.newPage();
  const visit = async (path: string) => {
    const res = await page.goto(path, { waitUntil: "domcontentloaded" });
    expect(res?.status(), path).toBe(200);
    await page.waitForLoadState("networkidle");
    const text = await page.locator("body").innerText();
    expect(text, path).not.toMatch(/something went wrong|application error|unexpected/i);
    expect(text, `${path} must show no money`).not.toMatch(MONEY);
    expect(text, `${path} must show no phone numbers`).not.toMatch(PHONES);
    return text;
  };

  let text = await visit("/app");
  expect(text).not.toMatch(/Alpha Sangeet|Beta Reception Night|Gamma Dinner/);

  text = await visit("/app/calendar");
  expect(text).toContain("Alpha Haldi");
  expect(text).toContain("Gamma Roka");
  expect(text).not.toMatch(/Alpha Sangeet|Beta Reception Night|Gamma Dinner/); // other people's events

  text = await visit("/app/projects");
  expect(text).toContain("Alpha Wedding");
  expect(text).toContain("Beta Reception"); // via the deliverable: the project row only
  expect(text).toContain("Gamma Engagement");

  text = await visit(`/app/projects/${ids.p1}`);
  expect(text).toContain("Alpha Wedding");
  text = await visit(`/app/projects/${ids.p1}/events`).catch(() => "");
  if (text) {
    expect(text).toContain("Alpha Haldi");
    expect(text).not.toContain("Alpha Sangeet");
  }
  for (const tab of ["crew", "deliverables", "footage", "requests", "notes"]) {
    text = await visit(`/app/projects/${ids.p1}/${tab}`).catch((e: Error) => `ERR ${e.message}`);
    expect(text, `${tab} tab`).not.toMatch(/Alpha Sangeet|Crew Two|Crew Three|Video Lead/);
  }
  text = await visit(`/app/projects/${ids.p2}`); // deliverable-linked: the row opens, its events and slots do not
  expect(text).toContain("Beta Reception");
  expect(text).not.toContain("Beta Reception Night");
  text = await visit(`/app/projects/${ids.p2}/events`).catch(() => "");
  expect(text).not.toContain("Beta Reception Night");
  expect(text).not.toContain("Drone");

  text = await visit("/app/post-production");
  expect(text).toContain("Teaser for Crew One");
  await visit("/app/requests");

  // money pages stay a real 404 for crew
  for (const path of ["/app/finances", `/app/projects/${ids.p1}/payments`, `/app/projects/${ids.p1}/expenses`, "/app/enquiries/import"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(404);
  }
  await ctx.close();
});

test("crew C1 straight to the database with their own token: own rows only, no money, no phones", async () => {
  const { token } = await login("c1");
  const ec = (await rest(token, "event_crew?select=id,team_member_id,slot_label")).body as { team_member_id: string }[];
  expect(ec.length).toBe(2);
  expect(ec.every((r) => r.team_member_id === ids.t1)).toBe(true); // never a teammate's slot
  expect(((await rest(token, `event_crew?id=eq.${ids.s2}&select=id`)).body as unknown[]).length).toBe(0);

  const ev = (await rest(token, "events?select=name")).body as { name: string }[];
  expect(ev.map((e) => e.name).sort()).toEqual(["Alpha Haldi", "Gamma Roka"]);
  const pr = (await rest(token, "projects?select=name")).body as { name: string }[];
  expect(pr.map((p) => p.name).sort()).toEqual(["Alpha Wedding", "Beta Reception", "Gamma Engagement"]);
  expect(((await rest(token, `events?project_id=eq.${ids.p2}&select=id`)).body as unknown[]).length).toBe(0); // deliverable-linked: no events

  // teammates on their own events: names and role titles; Crew Three (not on C1's events) is invisible
  const tmRows = (await rest(token, "team_members?select=name,role_title")).body as { name: string; role_title: string }[];
  expect(tmRows.map((t) => t.name).sort()).toEqual(["Crew One", "Crew Two"]);
  expect(tmRows.find((t) => t.name === "Crew Two")?.role_title).toBe("Videographer");
  for (const col of ["phone", "day_rate"]) expect((await rest(token, `team_members?select=${col}`)).status).toBe(403);

  for (const table of ["payments", "event_crew_private", "project_private", "expenses", "crew_payouts", "payment_receipts", "quotes", "clients", "leads", "services", "deliverable_types", "v_project_finance"]) {
    const r = await rest(token, `${table}?select=*`);
    const rows = Array.isArray(r.body) ? r.body : [];
    expect(rows.length, table).toBe(0);
  }

  // members and emails: only their own login row and profile
  expect(((await rest(token, "studio_members?select=user_id")).body as unknown[]).length).toBe(1);
  const prof = (await rest(token, "profiles?select=id,email")).body as { id: string }[];
  expect(prof.map((p) => p.id)).toEqual([ids.c1]);

  // clashes: only C1's own double-booking (Alpha Haldi + Gamma Roka, same day), never another crew member's
  const cl = (await rest(token, "v_crew_clashes?select=team_member_id,event_id,clashing_event_id")).body as { team_member_id: string; event_id: string; clashing_event_id: string }[];
  expect(cl.length).toBeGreaterThan(0);
  expect(cl.every((c) => c.team_member_id === ids.t1 && [ids.e1, ids.e4].includes(c.event_id) && [ids.e1, ids.e4].includes(c.clashing_event_id))).toBe(true);
});

test("crew C2 sees their own clash only; C3 and the unlinked C4 see just their own scope", async () => {
  const c2 = await login("c2");
  const cl = (await rest(c2.token, "v_crew_clashes?select=team_member_id,event_id")).body as { team_member_id: string }[];
  expect(cl.length).toBeGreaterThan(0);
  expect(cl.every((c) => c.team_member_id === ids.t2)).toBe(true);
  expect(((await rest(c2.token, "event_crew?select=id")).body as unknown[]).length).toBe(3);

  const c3 = await login("c3");
  expect(((await rest(c3.token, "v_crew_clashes?select=event_id")).body as unknown[]).length).toBe(0);
  expect(((await rest(c3.token, "events?select=name")).body as { name: string }[]).map((e) => e.name)).toEqual(["Beta Reception Night"]);
  expect(((await rest(c3.token, "team_members?select=name")).body as unknown[]).length).toBe(1);

  const c4 = await login("c4"); // crew login that is not linked to a team member
  for (const table of ["projects", "events", "event_crew", "team_members", "v_crew_clashes"]) {
    const col = table === "v_crew_clashes" ? "event_id" : "id"; // select=* on team_members is refused (phone and day rate are column-protected)
    expect(((await rest(c4.token, `${table}?select=${col}`)).body as unknown[]).length, table).toBe(0);
  }
});

test("crew cannot write the studio's storage folder; the manager can and still sees everything", async ({ browser }) => {
  const up = async (token: string, file: string) =>
    fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/studio-assets/${studioId}/${file}`, {
      method: "POST",
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "image/png" },
      body: Buffer.from("89504e470d0a1a0a", "hex"),
    });
  const crewRes = await up((await login("c1")).token, "crew.png");
  expect([400, 401, 403]).toContain(crewRes.status);
  expect((await up((await login("manager")).token, "manager.png")).status).toBe(200);
  expect((await up((await login("owner")).token, "owner.png")).status).toBe(200);

  const m = await login("manager");
  expect(((await rest(m.token, "projects?select=id")).body as unknown[]).length).toBe(3);
  expect(((await rest(m.token, "events?select=id")).body as unknown[]).length).toBe(5);
  expect(((await rest(m.token, "event_crew?select=id")).body as unknown[]).length).toBe(6);
  expect(((await rest(m.token, "team_members?select=id")).body as unknown[]).length).toBe(3);
  expect(((await rest(m.token, "payments?select=id")).body as unknown[]).length).toBe(1);
  const ctx = await context(browser, "manager");
  const page = await ctx.newPage();
  await page.goto(`/app/projects/${ids.p1}/events`);
  await expect(page.getByText("Alpha Sangeet").first()).toBeVisible();
  await expect(page.getByText("Alpha Haldi").first()).toBeVisible();
  await ctx.close();
});

test("crew day rates live in crew_role_rates only: crew read nothing, the old columns are gone, the manager reads them, settings saves to the new table", async ({ browser }) => {
  const roles = must("roles", await admin.from("crew_roles").select("id, name").eq("studio_id", studioId).order("sort_order"));
  expect(roles.length).toBeGreaterThan(0);
  const c1 = await login("c1");
  const mine = await rest(c1.token, "crew_role_rates?select=crew_role_id,full_day_rate");
  expect(mine.status).toBe(200);
  expect((mine.body as unknown[]).length).toBe(0);
  // Contract stage (step 5, stage 3): the old rate columns are gone from crew_roles, so a crew read of them is refused
  // (PostgREST answers 400, "column does not exist"), and so is the same read by the manager and the owner.
  const oldCol = await rest(c1.token, "crew_roles?select=full_day_rate");
  expect(oldCol.status).toBe(400);
  expect(JSON.stringify(oldCol.body)).toContain("full_day_rate");
  expect((await rest(c1.token, "crew_roles?select=half_day_rate")).status).toBe(400);
  // crew still read the role list, and a select * returns exactly these columns and nothing money-like
  const starCrew = await rest(c1.token, "crew_roles?select=*&limit=1");
  expect(starCrew.status).toBe(200);
  expect(Object.keys((starCrew.body as Record<string, unknown>[])[0] ?? {}).sort()).toEqual(["created_at", "id", "name", "sort_order", "studio_id"]);

  const m = await login("manager");
  expect(((await rest(m.token, "crew_role_rates?select=crew_role_id")).body as unknown[]).length).toBe(roles.length);

  // settings round trip as the owner: edit the first role's rates, save, read them back from the new table
  const ctx = await context(browser, "owner");
  const page = await ctx.newPage();
  const rateRow = async (roleId: string) => {
    const r = (await admin.from("crew_role_rates").select("full_day_rate, half_day_rate").eq("crew_role_id", roleId).maybeSingle()).data;
    return r ? [Number(r.full_day_rate), Number(r.half_day_rate)] : null;
  };
  /** Fill and save one role's row; retried as a whole because a dev server can hydrate after the first fill. */
  const setRates = async (i: number, full: string, half: string, roleId: string) =>
    expect(async () => {
      await page.locator(`#cr-full-${i}`).fill(full);
      await page.locator(`#cr-half-${i}`).fill(half);
      await page.getByRole("button", { name: "Save crew roles" }).click({ timeout: 3000 });
      await expect.poll(() => rateRow(roleId), { timeout: 4000 }).toEqual([Number(full), Number(half)]);
    }).toPass({ timeout: 45_000 });
  await page.goto("/app/settings/services");
  await setRates(0, "27500", "16500", roles[0].id);
  // crew_roles itself holds no rate any more (service role sees the same columns as crew)
  const star = (await admin.from("crew_roles").select("*").eq("id", roles[0].id).single()).data;
  expect(Object.keys(star ?? {}).sort()).toEqual(["created_at", "id", "name", "sort_order", "studio_id"]);

  // a role without a rate row shows "rate missing", never a silent 0; saving writes the row
  must("drop rate row", await admin.from("crew_role_rates").delete().eq("crew_role_id", roles[1].id));
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Rate missing for this role")).toHaveCount(1);
  await setRates(1, "9000", "5000", roles[1].id);
  await page.reload();
  await expect(page.getByText("Rate missing for this role")).toHaveCount(0);
  await ctx.close();
});

/** Pages crew must not open (Day 14 step 6): leads, quotes, team rates, settings, a new project, the calendar export, money. */
function blockedPaths(): string[] {
  return [
    "/app/enquiries", `/app/enquiries/${ids.lead}`, "/app/enquiries/import", "/app/enquiries/import/upload",
    "/app/quotes", `/app/quotes/${ids.quote}`, `/app/quotes/${ids.quote}/pdf`,
    "/app/team",
    "/app/settings", "/app/settings/studio", "/app/settings/services", "/app/settings/packages", `/app/settings/packages/${ids.lead}`,
    "/app/settings/payments", "/app/settings/deliverables", "/app/settings/team",
    "/app/projects/new", "/app/calendar/export", "/app/finances", "/app/finances/export",
    `/app/projects/${ids.p1}/payments`, `/app/projects/${ids.p1}/expenses`, `/app/projects/${ids.p1}/notes`,
  ];
}
const SECRETS = /Leaky Lead Name|Leaky Quote Title|Leaky Client|9811199999|₹|\bINR\b|91,?234/;

test("crew C1 get a real 404 on every owner/manager page, the same as a page that does not exist, and no content leaks", async ({ browser }) => {
  const ctx = await context(browser, "c1");
  const page = await ctx.newPage();
  const bodyOf = async (path: string) => {
    const res = await page.goto(path, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle");
    return { status: res?.status(), url: new URL(page.url()).pathname, text: (await page.locator("body").innerText()).replace(/\s+/g, " ").trim() };
  };
  const missing = await bodyOf(`/app/zz-not-a-page-${run}`);
  expect(missing.status).toBe(404);
  for (const path of blockedPaths()) {
    const raw = await ctx.request.get(path, { maxRedirects: 0 }); // no redirect: the first answer is the 404
    expect(raw.status(), `${path} raw`).toBe(404);
    expect(raw.headers()["content-type"] ?? "", `${path} must not be a pdf or csv`).not.toMatch(/pdf|csv/);
    const rawBody = await raw.text();
    expect(rawBody, `${path} raw body`).not.toMatch(SECRETS);
    const pdfOrCsv = path.endsWith("/pdf") || path.endsWith("/export") || path.endsWith("/upload");
    if (pdfOrCsv) continue;
    const got = await bodyOf(path);
    expect(got.status, `${path} page`).toBe(404);
    expect(got.url, `${path} stays on its own url (no redirect)`).toBe(path);
    expect(got.text, `${path} shows the same page as a missing one`).toBe(missing.text);
    expect(got.text, `${path} leaks nothing`).not.toMatch(SECRETS);
  }
  // the CSV upload route, with the headers a browser sends: still a 404 for crew
  const up = await ctx.request.post("/app/enquiries/import/upload", { headers: { origin: new URL(page.url()).origin, "sec-fetch-site": "same-origin" }, multipart: { step: "analyze", file: { name: "x.csv", mimeType: "text/csv", buffer: Buffer.from("Name,Phone\nA,+919811100099\n") } }, maxRedirects: 0 });
  expect(up.status(), "crew POST to the import upload").toBe(404);
  // a POST (what a Server Action or a form sends) to a blocked page is a bare 404 from the proxy and never reaches the page.
  // (Every real action also checks the role with getActionContext and the database checks it again with RLS.)
  const post = await ctx.request.post("/app/settings/studio", { data: "{}", headers: { "content-type": "text/plain", "next-action": "00" }, maxRedirects: 0 });
  expect(post.status(), "POST to a blocked page").toBe(404);
  expect(await post.text()).not.toMatch(SECRETS);
  await ctx.close();
});

test("the manager and the owner still open every one of those pages (200); /app/quotes has no index page", async ({ browser }) => {
  for (const who of ["manager", "owner"]) {
    const ctx = await context(browser, who);
    const page = await ctx.newPage();
    for (const path of blockedPaths()) {
      if (path === "/app/quotes" || path.startsWith("/app/settings/packages/") || path.endsWith("/upload") || path.endsWith("/payments") || path.endsWith("/expenses")) continue;
      const raw = await ctx.request.get(path, { maxRedirects: 0 });
      expect(raw.status(), `${who} ${path}`).toBe(200); // /app/settings answers 200 and sends the browser on to /app/settings/studio
    }
    const money = await page.goto(`/app/projects/${ids.p1}/payments`);
    expect(money?.status(), `${who} payments`).toBe(200);
    await ctx.close();
  }
});

test("crew C1 open every page in their menu and every detail page they are linked to (200)", async ({ browser }) => {
  const ctx = await context(browser, "c1");
  const page = await ctx.newPage();
  const open = async (path: string) => {
    const res = await page.goto(path, { waitUntil: "domcontentloaded" });
    expect(res?.status(), path).toBe(200);
    await page.waitForLoadState("networkidle");
    expect(await page.locator("body").innerText(), path).not.toMatch(/page not found|something went wrong|application error/i);
    await expect(page.locator("a[role='button']"), `${path}: no link may claim to be a button`).toHaveCount(0);
  };
  await open("/app");
  // the menu is whatever the sidebar shows crew: every link in it must open
  const menu = await page.locator("aside a[href^='/app'], nav a[href^='/app']").evaluateAll((els) => [...new Set(els.map((e) => (e as HTMLAnchorElement).getAttribute("href") ?? ""))]);
  expect(menu.length).toBeGreaterThanOrEqual(5);
  for (const href of menu) await open(href);
  for (const path of ["/app", "/app/projects", "/app/calendar", "/app/post-production", "/app/requests"]) expect(menu, `menu has ${path}`).toContain(path);
  for (const path of blockedPaths()) expect(menu, `menu must not list ${path}`).not.toContain(path);
  // detail pages: a project and each tab crew are shown, a project reached through a deliverable, and a calendar event
  for (const p of [ids.p1, ids.p2, ids.p3]) {
    await open(`/app/projects/${p}`);
    const tabs = await page.locator(`a[href^='/app/projects/${p}/']`).evaluateAll((els) => [...new Set(els.map((e) => (e as HTMLAnchorElement).getAttribute("href") ?? ""))]);
    for (const href of tabs) {
      expect(href, "crew are never offered a money tab").not.toMatch(/\/(payments|expenses|notes)(\/|$)/);
      await open(href);
    }
  }
  await open(`/app/calendar?date=${day(20)}&view=week`);
  await ctx.close();
});

test("the seeded demo crew login (crew1) sees only their own events, if the demo is loaded", async () => {
  const jar = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data, error } = await jar.auth.signInWithPassword({ email: "crew1@demo-studio.example.com", password: "demo-crew1-pass" });
  test.skip(!!error || !data.session, "demo crew1 is not seeded on this stack");
  const token = data.session!.access_token;
  const mine = (await rest(token, "event_crew?select=team_member_id")).body as { team_member_id: string }[];
  expect(mine.length).toBeGreaterThan(0);
  expect(new Set(mine.map((r) => r.team_member_id)).size).toBe(1);
  expect(((await rest(token, "payments?select=id")).body as unknown[]).length).toBe(0);
  expect((await rest(token, "team_members?select=phone")).status).toBe(403);
});
