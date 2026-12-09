import fs from "node:fs";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types";
import { AUTH_DIR, loadTestEnv, OWNER_STATE, STUDIO_FILE, type TestStudio } from "./env";
import { localAdmin } from "./supabase";

/**
 * Local stack only. Creates a throwaway owner (email + password; the app itself
 * is Google-only), their studio with rates, UPI and a package, and saves a
 * signed-in browser state in the same cookie format @supabase/ssr uses.
 */
export default async function globalSetup() {
  const env = loadTestEnv(); // throws unless Supabase is local
  const admin = localAdmin();
  const run = Date.now().toString(36);
  // Fresh rate-limit counters: a re-run within the hour must not trip the public pages' limits (local test database only).
  for (const table of ["public_rate_limits", "enquiry_rate_limits", "portal_rate_limits"] as const) {
    const cleared = await admin.from(table).delete().not("id", "is", null);
    if (cleared.error) throw new Error(`clear ${table}: ${cleared.error.message}`);
  }

  const email = `e2e-owner-${run}@example.test`;
  const password = `e2e-${run}-${Math.random().toString(36).slice(2)}`;

  const { error: userError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: "E2E Owner" },
  });
  if (userError) throw new Error(`createUser: ${userError.message}`);

  // Sign in through @supabase/ssr so the cookies are exactly what the app reads.
  const jar = new Map<string, string>();
  const ssr = createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const { data: signIn, error: signInError } = await ssr.auth.signInWithPassword({ email, password });
  if (signInError || !signIn.session) throw new Error(`signIn: ${signInError?.message}`);

  // Studio setup as the owner (through RLS and grants, like the app).
  const owner = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${signIn.session.access_token}` } },
  });
  const slug = `e2e-${run}`;
  const name = "E2E Studio";
  const { data: studioId, error: studioError } = await owner.rpc("create_studio", {
    p_name: name,
    p_slug: slug,
    p_whatsapp: "+919820012345",
    p_city: "Mumbai",
  });
  if (studioError || !studioId) throw new Error(`create_studio: ${studioError?.message}`);

  const must = <T>(label: string, r: { error: { message: string } | null; data?: T | null }): T => {
    if (r.error) throw new Error(`${label}: ${r.error.message}`);
    return r.data as T;
  };
  must("studio", await owner.from("studios").update({
    upi_id: "e2e.studio@okhdfcbank",
    upi_payee_name: "E2E Studio",
    onboarding_completed: true,
  }).eq("id", studioId));

  const roles = must<{ id: string; name: string }[]>(
    "roles",
    await owner.from("crew_roles").select("id, name").eq("studio_id", studioId).order("sort_order"),
  );
  const candid = roles.find((r) => r.name === "Candid Photographer");
  if (!candid) throw new Error("seeded Candid Photographer role missing");
  must("rates", await owner.from("crew_role_rates").update({ full_day_rate: 25000, half_day_rate: 15000 }).eq("crew_role_id", candid.id));

  const led = must<{ id: string }>("led", await owner.from("services").select("id").eq("studio_id", studioId).eq("name", "LED Screen").single());
  must("led price", await owner.from("services").update({ price: 20000 }).eq("id", led.id));
  const photos = must<{ id: string }>("photos", await owner.from("deliverable_types").select("id").eq("studio_id", studioId).eq("name", "Edited Photos").single());

  // 1 half-day Candid at Haldi (15,000) + 2 full-day at the Wedding (50,000) + LED (20,000) = 85,000
  const packageName = "E2E Gold";
  must("package", await owner.from("packages").insert({
    studio_id: studioId,
    name: packageName,
    price: null,
    items: {
      events: [
        { name: "Haldi", crew: [{ crew_role_id: candid.id, qty: 1, day: "half" }] },
        { name: "Wedding", crew: [{ crew_role_id: candid.id, qty: 2, day: "full" }] },
      ],
      services: [{ service_id: led.id, qty: 1 }],
      deliverables: [{ deliverable_type_id: photos.id, spec: "" }],
    },
  }));

  fs.mkdirSync(AUTH_DIR, { recursive: true });
  const cookies = [...jar].map(([cname, value]) => ({
    name: cname,
    value,
    domain: "localhost",
    path: "/",
    expires: -1,
    httpOnly: false,
    secure: false,
    sameSite: "Lax" as const,
  }));
  fs.writeFileSync(OWNER_STATE, JSON.stringify({ cookies, origins: [] }, null, 2));
  const studio: TestStudio = { slug, studioId, name, packageName, ownerEmail: email };
  fs.writeFileSync(STUDIO_FILE, JSON.stringify(studio, null, 2));
}
