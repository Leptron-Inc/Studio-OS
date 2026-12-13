import { Card, CardContent } from "@/components/ui/card";
import { formatMoney } from "@/lib/money";
import type { MonthTotal } from "../stats";
import { DeltaPill } from "./DeltaPill";

/** Money received per month: capsule track, amber bars, this month in ink with a dark tooltip (others on hover). Plain CSS, no chart library. */
export function RevenueBars({ months, thisMonth, delta }: { months: MonthTotal[]; thisMonth: number; delta: number | null }) {
  const max = Math.max(...months.map((m) => m.total), 1);
  const total = months.reduce((a, m) => a + m.total, 0);
  return (
    <Card>
      <CardContent className="@container h-full gap-4">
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
        <ul className="flex min-h-48 flex-1 items-stretch gap-1.5 pt-8" aria-label="Money received per month">
          {months.map((m, i) => {
            const last = i === months.length - 1;
            const h = m.total > 0 ? Math.max(10, (m.total / max) * 100) : 0;
            return (
              <li key={m.key} className="group relative flex min-w-0 flex-1 flex-col items-center gap-1.5">
                <div className="relative w-full max-w-7 flex-1">
                  <div className="absolute inset-0 overflow-hidden rounded-full bg-chart-track">
                    <div
                      className={`bar-grow absolute inset-x-0 bottom-0 rounded-full ${last ? "bg-gold" : "bg-chart-neutral"}`}
                      style={{ height: `${h}%`, ["--i" as string]: i }}
                    />
                  </div>
                  <span
                    aria-hidden
                    className={`pointer-events-none absolute z-10 -translate-y-full rounded-lg bg-primary px-2 py-1 text-xs font-semibold whitespace-nowrap text-primary-foreground shadow-card transition-opacity ${last ? "right-0 opacity-100" : "left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100"}`}
                    style={{ bottom: `calc(${h}% + 6px)` }}
                  >
                    {m.label} · {formatMoney(m.total)}
                  </span>
                </div>
                <span aria-hidden className={`text-[11px] leading-none text-muted-foreground ${i % 2 === 1 ? "@max-md:invisible" : ""}`}>{m.label}</span>
                <span className="sr-only">{m.label}: {formatMoney(m.total)}</span>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
