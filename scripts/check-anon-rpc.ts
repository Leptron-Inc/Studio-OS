/**
 * Day 14 step 3: proves the public anon key can NOT call the six public functions (or the rate-limit gate).
 * Read-only in effect: PostgREST refuses each call with "permission denied" before the function runs, so no data is
 * created or changed. Safe to run against production after migration B; before it, the calls would run, so it
 * stops with a warning on the first one that is not refused (using made-up arguments that change nothing).
 *
 *   node scripts/check-anon-rpc.ts <supabase-url> <anon-key>
 *   (the anon key is public: it ships in the browser bundle. Never pass the service-role key.)
 */
export {}; // makes this file a module (top-level await)
const [url, anonKey] = process.argv.slice(2);
if (!url || !anonKey) {
  console.error("usage: node scripts/check-anon-rpc.ts <supabase-url> <anon-key>");
  process.exit(2);
}
if (JSON.parse(Buffer.from(anonKey.split(".")[1] ?? "", "base64url").toString() || "{}").role === "service_role") {
  console.error("Refusing: that is a service-role key.");
  process.exit(2);
}

const zero = "0".repeat(32);
const calls: [string, Record<string, unknown>][] = [
  ["get_public_studio", { p_slug: "no-such-studio-zz" }],
  ["submit_enquiry", { p_slug: "no-such-studio-zz", p_name: "x", p_phone: "+910000000000", p_client_key: "forged" }],
  ["get_public_quote", { p_token: zero }],
  ["mark_quote_viewed", { p_token: zero }],
  ["accept_quote", { p_token: zero, p_name: "x y", p_expected_total: 1 }],
  ["request_quote_changes", { p_token: zero, p_message: "x" }],
  ["_public_allow", { p_kind: "quote_read", p_subject: "x", p_key: "y" }],
];

let failed = 0;
for (const [fn, body] of calls) {
  const res = await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  const refused = (res.status === 401 || res.status === 403) && /permission denied/i.test(text);
  console.log(`${refused ? "refused " : "ALLOWED?"} ${String(res.status)} ${fn}`);
  if (!refused) {
    failed++;
    break; // don't keep calling functions that may run
  }
}
console.log(failed === 0 ? "ALL REFUSED" : "NOT REFUSED: stop and check the grants");
process.exit(failed === 0 ? 0 : 1);
