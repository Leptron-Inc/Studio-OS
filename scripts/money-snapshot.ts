/**
 * Day 14 step 5: proves the Finances numbers do not move. LOCAL stack only (loadLocalEnv refuses anything else).
 * Signs in as the demo owner, downloads the three Finances CSV exports for one wide custom range from the running demo
 * server, and prints a sha256 and byte length for each. Run it before and after a change and compare:
 *   node scripts/money-snapshot.ts [out.json]
 * The SQL half (v_project_finance rows, totals) is supabase/tests/money_snapshot.sql, run with `npx supabase db query`.
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { DEMO_PORT, LOGINS } from "./demoConfig.ts";
import { loadLocalEnv } from "./localGuard.ts";
import { localSessionCookies } from "./session.ts";

const env = loadLocalEnv();
const owner = LOGINS.owner;
const cookies = await localSessionCookies(env, owner.email, owner.password);
const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");

const out: Record<string, { sha256: string; bytes: number; lines: number }> = {};
for (const tab of ["projects", "company", "transactions"]) {
  const res = await fetch(`http://localhost:${DEMO_PORT}/app/finances/export?tab=${tab}&from=2020-01-01&to=2030-12-31`, { headers: { cookie: cookieHeader } });
  if (res.status !== 200) throw new Error(`export ${tab}: HTTP ${res.status}`);
  const body = Buffer.from(await res.arrayBuffer());
  out[tab] = { sha256: createHash("sha256").update(body).digest("hex"), bytes: body.length, lines: body.toString("utf8").split("\n").length };
}
console.log(JSON.stringify(out, null, 2));
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(out, null, 2));
