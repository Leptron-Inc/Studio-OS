import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canLoadDemo, dashboardExcludesDemo, notDemoProjectOr, parseDemoState } from "./rule.ts";

const ID = "11111111-1111-4111-8111-111111111111";

describe("dashboard counts demo only while nothing real exists", () => {
  it("empty studio: no demo, nothing excluded, can load", () => {
    const s = { demoProjectId: null, hasRealData: false };
    assert.equal(dashboardExcludesDemo(s), false);
    assert.equal(canLoadDemo(s), true);
  });
  it("demo loaded, nothing real: counted in the dashboard, can't load again", () => {
    const s = { demoProjectId: ID, hasRealData: false };
    assert.equal(dashboardExcludesDemo(s), false);
    assert.equal(canLoadDemo(s), false);
  });
  it("a real lead or project exists: demo is out of every total and can't be loaded", () => {
    for (const demoProjectId of [ID, null]) {
      const s = { demoProjectId, hasRealData: true };
      assert.equal(dashboardExcludesDemo(s), true);
      assert.equal(canLoadDemo(s), false);
    }
  });
});

describe("parseDemoState", () => {
  it("reads the RPC result", () => {
    assert.deepEqual(parseDemoState({ demo_project_id: ID, has_real_data: false }), { demoProjectId: ID, hasRealData: false });
    assert.deepEqual(parseDemoState({ demo_project_id: null, has_real_data: true }), { demoProjectId: null, hasRealData: true });
  });
  it("treats anything odd as real data (never loads or counts demo by mistake)", () => {
    for (const bad of [null, undefined, "x", 3, [], {}]) {
      const s = parseDemoState(bad);
      assert.equal(s.hasRealData, true);
      assert.equal(canLoadDemo(s), false);
      assert.equal(dashboardExcludesDemo(s), true);
    }
  });
});

describe("notDemoProjectOr", () => {
  it("keeps company rows (no project) and every other project", () =>
    assert.equal(notDemoProjectOr(ID), `project_id.is.null,project_id.neq.${ID}`));
  it("is null when there is no demo project", () => assert.equal(notDemoProjectOr(null), null));
  it("can name another column", () => assert.equal(notDemoProjectOr(ID, "x"), `x.is.null,x.neq.${ID}`));
});
