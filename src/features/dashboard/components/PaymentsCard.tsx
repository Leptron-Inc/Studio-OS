import Link from "next/link";
import { WhatsAppButton } from "@/components/app/WhatsAppButton";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { DashboardData } from "../queries";
import { DashCard, EmptyLine, MiniStat } from "./DashCard";

type Data = Extract<DashboardData, { kind: "data" }>;

/** Overdue total, the 5 longest overdue with a one-tap WhatsApp reminder, and what falls due in 7 days. */
export function PaymentsCard({ p }: { p: Data["payments"] }) {
  return (
    <DashCard title="Payments" href="/app/finances">
      <div className="grid grid-cols-2 gap-2">
        <MiniStat label={`Overdue${p.overdueCount ? ` · ${p.overdueCount}` : ""}`} value={formatMoney(p.overdueTotal)} danger={p.overdueTotal > 0} />
        <MiniStat label={`Due in 7 days${p.dueSoon.count ? ` · ${p.dueSoon.count}` : ""}`} value={formatMoney(p.dueSoon.total)} />
      </div>
      {p.top.length === 0 ? (
        <EmptyLine>No overdue payments.</EmptyLine>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {p.top.map((o) => (
            <li key={o.payment_id} className="subcard flex items-start justify-between gap-2 p-3">
              <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full bg-[var(--dot-red)]" />
              <Link href={`/app/projects/${o.project_id}/payments`} className="min-w-0 flex-1 hover:underline">
                <span className="block text-sm font-medium break-words">{o.project_name}</span>
                <span className="block text-xs text-muted-foreground break-words">{o.instalment} · {formatMoney(o.balance)} · due {formatDate(o.due_date)}</span>
              </Link>
              <WhatsAppButton href={o.whatsapp} size="sm" variant="outline" disabledReason="No usable client phone number">Remind</WhatsAppButton>
            </li>
          ))}
        </ul>
      )}
    </DashCard>
  );
}
