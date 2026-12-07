import type { CustomRange, FinanceRange } from "./ranges.ts";

export const TABS = ["projects", "company", "transactions"] as const;
export type FinanceTab = (typeof TABS)[number];
export const TAB_LABELS: Record<FinanceTab, string> = { projects: "By project", company: "Company expenses", transactions: "All transactions" };

export function parseTab(v: string | string[] | undefined): FinanceTab {
  const s = Array.isArray(v) ? v[0] : v;
  return (TABS as readonly string[]).includes(s ?? "") ? (s as FinanceTab) : "projects";
}

/** URL for the finances page (or its CSV export) with the current tab, period and page. Defaults are left out. */
export function financeHref(base: string, o: { tab: FinanceTab; range: FinanceRange; custom?: CustomRange | null; page?: number }): string {
  const q = new URLSearchParams();
  if (o.tab !== "projects") q.set("tab", o.tab);
  if (o.range !== "month") q.set("range", o.range);
  if (o.range === "custom" && o.custom) {
    q.set("from", o.custom.from);
    q.set("to", o.custom.to);
  }
  if (o.page && o.page > 1) q.set("page", String(o.page));
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}
