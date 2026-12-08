/**
 * Pure rules for the demo wedding. No imports, so `node --test` runs this file as it is.
 *
 * The demo wedding is sample data. It is never mixed into real numbers:
 *  - Finances, the CSV exports and receipts always leave it out.
 *  - The dashboard counts it only while the studio has no real lead and no real project (so the
 *    first screen after "Load demo wedding" is not empty). Once anything real exists, it is out
 *    of every total there too.
 */
export type DemoState = { demoProjectId: string | null; hasRealData: boolean };

/** Dashboard: leave demo rows out of counts and totals? */
export function dashboardExcludesDemo(s: DemoState): boolean {
  return s.hasRealData;
}

/** The "Load demo wedding" button: only into a studio with nothing real and no demo yet. */
export function canLoadDemo(s: DemoState): boolean {
  return !s.hasRealData && s.demoProjectId === null;
}

/** Narrow the demo_state RPC's JSON. Anything unexpected reads as "real data exists": the safe side, nothing is loaded or counted. */
export function parseDemoState(v: unknown): DemoState {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return { demoProjectId: null, hasRealData: true };
  const o = v as Record<string, unknown>;
  return {
    demoProjectId: typeof o.demo_project_id === "string" ? o.demo_project_id : null,
    hasRealData: o.has_real_data !== false,
  };
}

/** PostgREST `or` filter that keeps rows with no project and rows of any project except the demo one. Null: nothing to leave out. */
export function notDemoProjectOr(demoProjectId: string | null, column = "project_id"): string | null {
  return demoProjectId ? `${column}.is.null,${column}.neq.${demoProjectId}` : null;
}
