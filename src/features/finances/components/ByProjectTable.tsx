import Link from "next/link";
import { ChevronRight, FolderOpen } from "lucide-react";
import { AmountChip } from "@/components/app/AmountChip";
import { EmptyState } from "@/components/app/EmptyState";
import { StatusBadge } from "@/components/app/StatusBadge";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { ProjectFinanceRow } from "../queries";

const th = "px-2.5 py-2.5 text-left text-sm font-medium text-muted-foreground sm:px-4";
const td = "px-2.5 py-3 text-sm sm:px-4";

/** One row per project with money activity in the period; open a row to see its payment schedule. */
export function ByProjectTable({ rows }: { rows: ProjectFinanceRow[] }) {
  if (rows.length === 0) {
    return <EmptyState icon={FolderOpen} title="No project money in this period" description="Pick a longer period, or record a payment on a project." />;
  }
  return (
    <ul className="flex flex-col gap-2" data-testid="by-project">
      {rows.map((r) => (
        <li key={r.project_id} className="subcard">
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-3 p-3 sm:px-4 [&::-webkit-details-marker]:hidden">
              <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{r.project}</p>
                <p className="truncate text-sm text-muted-foreground">{r.client || "No client"} · contract {formatMoney(r.contract)}</p>
              </div>
              <div className="hidden gap-6 text-right text-sm sm:flex">
                <span><span className="block text-muted-foreground">Received</span>{formatMoney(r.received)}</span>
                <span><span className="block text-muted-foreground">Balance due</span>{formatMoney(r.balance_due)}</span>
                <span><span className="block text-muted-foreground">Profit</span>{formatMoney(r.profit)}</span>
              </div>
              <AmountChip value={r.received} tone="in" className="sm:hidden" />
            </summary>
            <div className="border-t p-3 sm:px-4">
              <dl className="mb-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
                {[
                  ["Received", r.received], ["Expenses", r.expenses], ["Crew payouts", r.payouts], ["Profit (period)", r.profit], ["Overdue now", r.overdue],
                ].map(([k, v]) => (
                  <div key={k as string}>
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="font-medium tabular-nums">{formatMoney(v as number)}</dd>
                  </div>
                ))}
              </dl>
              {r.schedule.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className={th}>Instalment</th>
                        <th className={th}>Due</th>
                        <th className={`${th} text-right`}>Paid / amount</th>
                        <th className={th}>Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {r.schedule.map((s, i) => (
                        <tr key={`${s.name}-${i}`}>
                          <td className={td}>{s.name}</td>
                          <td className={`${td} whitespace-nowrap`}>{s.due_date ? formatDate(s.due_date) : "-"}</td>
                          <td className={`${td} whitespace-nowrap text-right tabular-nums`}>{formatMoney(s.paid)} / {formatMoney(s.amount)}</td>
                          <td className={td}><StatusBadge status={s.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <Link href={`/app/projects/${r.project_id}/payments`} className="mt-3 inline-block text-sm font-medium text-primary hover:underline">
                Open payments
              </Link>
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
