import { sparkPath } from "./sparkPath";

/** Thin line chart for a short series. Decorative: the numbers it shows are always printed next to it. */
export function Sparkline({ values, className }: { values: readonly number[]; className?: string }) {
  const d = sparkPath(values, 120, 32, 2);
  if (!d) return null;
  return (
    <svg viewBox="0 0 120 32" preserveAspectRatio="none" aria-hidden className={className ?? "h-8 w-full"}>
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" opacity="0.7" />
    </svg>
  );
}
