import assert from "node:assert/strict";
import test from "node:test";
import { demoLinkEnabled } from "./demoLink.ts";

const local = { NODE_ENV: "development", DEMO_LINK: "1", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" };

test("demo link: on only for a dev server with the flag and a local Supabase", () => {
  assert.equal(demoLinkEnabled(local), true);
  assert.equal(demoLinkEnabled({ ...local, NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321" }), true);
});

test("demo link: off in production, without the flag, or against a remote Supabase", () => {
  assert.equal(demoLinkEnabled({ ...local, NODE_ENV: "production" }), false);
  assert.equal(demoLinkEnabled({ ...local, DEMO_LINK: undefined }), false);
  assert.equal(demoLinkEnabled({ ...local, DEMO_LINK: "true" }), false);
  assert.equal(demoLinkEnabled({ ...local, NEXT_PUBLIC_SUPABASE_URL: "https://abcd.supabase.co" }), false);
  assert.equal(demoLinkEnabled({ ...local, NEXT_PUBLIC_SUPABASE_URL: "http://localhost.evil.com" }), false);
  assert.equal(demoLinkEnabled({ ...local, NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1@evil.com" }), false);
  assert.equal(demoLinkEnabled({ ...local, NEXT_PUBLIC_SUPABASE_URL: undefined }), false);
  assert.equal(demoLinkEnabled({}), false);
});
