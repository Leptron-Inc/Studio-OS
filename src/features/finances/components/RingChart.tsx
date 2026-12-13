import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { arcDash, type RingSegment } from "../ring";

const STROKE = ["stroke-chart-ring-1", "stroke-chart-ring-2", "stroke-chart-ring-3", "stroke-chart-ring-4"] as const;
const DOT = ["bg-chart-ring-1", "bg-chart-ring-2", "bg-chart-ring-3", "bg-chart-ring-4"] as const;
const SIZE = 176;
const GAP = 15;
const WIDTH = 10;

/**
 * Concentric rings, one per category; each arc is that category's share of all spend. Plain SVG.
 * Ring and legend sit side by side and centred; from 1280px (a narrow side card) the legend goes under the ring.
 */
export function RingChart({ segments, total, labelFor, emptyText }: { segments: RingSegment[]; total: number; labelFor: (key: string) => string; emptyText: string }) {
  if (segments.length === 0) {
    return <p className="subcard p-4 text-sm text-muted-foreground">{emptyText}</p>;
  }
  const centre = SIZE / 2;
  const outer = centre - WIDTH / 2 - 2;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center sm:gap-8 xl:flex-col xl:gap-4">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="size-44 shrink-0" role="img" aria-label={`Spending by category, ${formatMoney(total)} in total`}>
        {segments.map((s, i) => {
          const r = outer - i * GAP;
          const [vis, gap] = arcDash(s.share, r);
          return (
            <g key={s.key} transform={`rotate(-90 ${centre} ${centre})`} fill="none" strokeWidth={WIDTH}>
              <circle cx={centre} cy={centre} r={r} className="stroke-chart-track" />
              <circle cx={centre} cy={centre} r={r} className={STROKE[i % 4]} strokeLinecap="round" strokeDasharray={`${vis} ${gap}`} />
            </g>
          );
        })}
      </svg>
      <ul className="flex w-full min-w-0 max-w-sm flex-col gap-2 sm:w-72 xl:w-full">
        {segments.map((s, i) => (
          <li key={s.key} className="flex items-center gap-2 text-sm">
            <span className={cn("size-2.5 shrink-0 rounded-full", DOT[i % 4])} aria-hidden />
            <span className="min-w-0 flex-1">{labelFor(s.key)}</span>
            <span className="font-medium tabular-nums">{formatMoney(s.amount)}</span>
            <span className="w-10 text-right text-muted-foreground tabular-nums">{Math.round(s.share * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
