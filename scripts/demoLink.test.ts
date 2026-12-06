import assert from "node:assert/strict";
import test from "node:test";
import { demoLinkFor, buildDemoLinkUrl } from "./demoLink.ts";
import { NotLocalError, type LocalEnv } from "./localGuard.ts";

const remote: LocalEnv = { NEXT_PUBLIC_SUPABASE_URL: "https://abcd.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "x", SUPABASE_SERVICE_ROLE_KEY: "y" } as LocalEnv;

test("demo link: refuses a non-local Supabase before any network call", async () => {
  await assert.rejects(() => demoLinkFor(remote, "owner", 3200), NotLocalError);
});

test("demo link: URL points at localhost and encodes the token", () => {
  assert.equal(buildDemoLinkUrl(3200, "a b&c"), "http://localhost:3200/auth/demo?token_hash=a%20b%26c");
});
