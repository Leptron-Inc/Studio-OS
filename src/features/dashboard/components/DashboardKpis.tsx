import Link from "next/link";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { CountUp } from "@/components/app/viz/CountUp";
import { DotNumber } from "@/components/app/viz/DotNumber";
import { KpiCard } from "@/components/app/viz/KpiCard";
import { Sparkline } from "@/components/app/viz/Sparkline";
import type { DashboardData } from "../queries";
import { deltaPercent } from "../stats";
import { DeltaPill } from "./DeltaPill";

type Data = Extract<DashboardData, { kind: "data" }>;

/** Four gradient KPI cards. Dot-matrix digits on three of them (revenue, balance, events); the enquiry count is plain text. */
export function DashboardKpis({ d }: { d: Data }) {
  const next = d.week[0];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
      <KpiCard tone="amber" title="Revenue received · this month" mesh>
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <DotNumber value={d.month.received} format="inr" prefix="₹" />
            <DeltaPill value={deltaPercent(d.month.received, d.month.receivedPrev)} />
          </div>
          <Sparkline values={d.months.map((m) => m.total)} className="h-8 w-full text-[#231A10]" />
        </div>
      </KpiCard>

      <KpiCard tone="rose" title="Balance due" mesh>
        <div className="flex flex-col gap-1.5">
          <DotNumber value={d.month.balanceDue} format="inr" prefix="₹" />
          <p className="text-sm font-medium text-gold-ink-soft">
            {d.payments.overdueTotal > 0 ? `${formatMoney(d.payments.overdueTotal)} overdue` : "Nothing overdue"}
            {d.payments.dueSoon.count > 0 && ` · ${formatMoney(d.payments.dueSoon.total)} due in 7 days`}
          </p>
        </div>
      </KpiCard>

      <KpiCard tone="sage" title="New enquiries · this week">
        <div className="flex flex-col gap-1.5">
          <p className="text-5xl leading-none font-bold tracking-tight tabular-nums">
            <CountUp value={d.enquiries.newThisWeek} />
          </p>
          <p className="text-sm font-medium text-gold-ink-soft">
            {d.enquiries.followUpsDue > 0 ? `${d.enquiries.followUpsDue} ${d.enquiries.followUpsDue === 1 ? "follow-up" : "follow-ups"} due` : "No follow-ups due"}
            {d.enquiries.conversion !== null && ` · ${d.enquiries.conversion}% converted`}
          </p>
        </div>
      </KpiCard>

      <KpiCard tone="lavender" title="Events · next 7 days">
        <div className="flex flex-col gap-1.5">
          <DotNumber value={d.week.length} label={`${d.week.length} events in the next 7 days`} />
          <p className="truncate text-sm font-medium text-gold-ink-soft">
            {next ? (
              <Link href={`/app/projects/${next.project_id}`} className="underline-offset-2 hover:underline">
                Next: {next.name} · {formatDate(next.date)}
              </Link>
            ) : (
              "Nothing booked this week"
            )}
          </p>
        </div>
      </KpiCard>
    </div>
  );
}
