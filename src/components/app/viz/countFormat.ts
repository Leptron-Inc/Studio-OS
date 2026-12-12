export type CountFormat = "int" | "inr";

/** "1,08,000" (Indian digit grouping, no currency sign) or a plain integer. The sign and units are set beside it by the caller. */
export function formatCount(value: number, format: CountFormat): string {
  const v = Math.round(value);
  return format === "inr" ? new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(v) : String(v);
}
