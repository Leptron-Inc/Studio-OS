import { formatMoney } from "@/lib/money";
import type { DashboardData } from "../queries";
import { DashCard, MiniStat } from "./DashCard";
import { DeltaPill } from "./DeltaPill";
import { deltaPercent } from "../stats";

type Data = Extract<DashboardData, { kind: "data" }>;

export function PostProductionCard({ post }: { post: Data["post"] }) {
  return (
    <DashCard title="Post-production" href="/app/post-production">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] gap-x-3 gap-y-2">
        <MiniStat label="In progress" value={post.in_progress} />
        <MiniStat label="In review" value={post.review} />
        <MiniStat label="Overdue" value={post.overdue} danger={post.overdue > 0} />
      </div>
    </DashCard>
  );
}

export function RequestsCard({ pending }: { pending: number }) {
  return (
    <DashCard title="Client requests" href="/app/requests">
      <MiniStat label={pending === 1 ? "request waiting" : "requests waiting"} value={pending} danger={pending > 0} />
    </DashCard>
  );
}

/** Owner/manager only: this calendar month, cash basis (same as Finances). Rows, so big rupee amounts never run together. */
export function ThisMonthCard({ m }: { m: Data["month"] }) {
  const row = "flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5";
  return (
    <DashCard title="This month" href="/app/finances">
      <dl className="flex flex-col gap-2">
        <div className={row}>
          <dt className="text-sm text-muted-foreground">Received</dt>
          <dd className="ml-auto flex flex-wrap items-center justify-end gap-2 text-lg font-semibold tracking-tight tabular-nums">
            <DeltaPill value={deltaPercent(m.received, m.receivedPrev)} />
            {formatMoney(m.received)}
          </dd>
        </div>
        <div className={row}>
          <dt className="text-sm text-muted-foreground">Balance due</dt>
          <dd className="ml-auto text-lg font-semibold tracking-tight tabular-nums">{formatMoney(m.balanceDue)}</dd>
        </div>
        <div className={row}>
          <dt className="text-sm text-muted-foreground">Profit</dt>
          <dd className={`ml-auto text-lg font-semibold tracking-tight tabular-nums ${m.profit < 0 ? "text-status-red-fg" : ""}`}>{formatMoney(m.profit)}</dd>
        </div>
      </dl>
    </DashCard>
  );
}
