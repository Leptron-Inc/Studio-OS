import { Card, CardContent } from "@/components/ui/card";
import { formatMoney } from "@/lib/money";
import type { MonthTotal } from "../stats";
import { DeltaPill } from "./DeltaPill";

/** Money received per month: grey capsule track, lime bar. Plain CSS, no chart library. */
export function RevenueBars({ months, thisMonth, delta }: { months: MonthTotal[]; thisMonth: number; delta: number | null }) {
  const max = Math.max(...months.map((m) => m.total), 1);
  const total = months.reduce((a, m) => a + m.total, 0);
  return (
    <Card>
      <CardContent className="gap-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-medium text-muted-foreground">Received, last 12 months</span>
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-2xl font-medium tracking-tight tabular-nums">{formatMoney(total)}</span>
            <span className="text-sm text-muted-foreground">
              {formatMoney(thisMonth)} this month
            </span>
            <DeltaPill value={delta} />
          </span>
        </div>
        <ul className="flex h-44 items-stretch gap-1.5" aria-label="Money received per month">
          {months.map((m) => (
            <li key={m.key} className="flex min-w-0 flex-1 flex-col items-center gap-1.5" title={`${m.label}: ${formatMoney(m.total)}`}>
              <div className="relative w-full max-w-7 flex-1 overflow-hidden rounded-full bg-chart-track">
                <div className="absolute inset-x-0 bottom-0 rounded-full bg-chart-lime" style={{ height: m.total > 0 ? `${Math.max(10, (m.total / max) * 100)}%` : 0 }} />
              </div>
              <span className="text-xs text-muted-foreground">{m.label}</span>
              <span className="sr-only">{formatMoney(m.total)}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
