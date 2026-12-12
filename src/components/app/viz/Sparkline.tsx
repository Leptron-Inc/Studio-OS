import { sparkPath } from "./sparkPath";

/** Thin line chart for a short series, in the accent (gold) at 2px or more. Decorative: the numbers it shows are always printed next to it. */
export function Sparkline({ values, className }: { values: readonly number[]; className?: string }) {
  const d = sparkPath(values, 120, 32, 3);
  if (!d) return null;
  return (
    <svg viewBox="0 0 120 32" preserveAspectRatio="none" aria-hidden className={className ?? "h-8 w-full"}>
      <path d={d} fill="none" stroke="var(--gold)" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
