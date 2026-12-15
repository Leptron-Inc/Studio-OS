import Link from "next/link";
import { ChevronRight, FolderOpen } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { StatusBadge } from "@/components/app/StatusBadge";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ProjectFinanceRow } from "../queries";

const th = "px-2.5 py-2.5 text-left text-sm font-medium text-muted-foreground sm:px-4";
const td = "px-2.5 py-3 text-sm sm:px-4";

/** One row per project with money activity in the period; open a row to see its payment schedule. Money colours: received green, a loss muted red, the rest ink. */
export function ByProjectTable({ rows }: { rows: ProjectFinanceRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="[&>div]:rounded-none [&>div]:border-0">
        <EmptyState icon={FolderOpen} title="No project money in this period" description="Pick a longer period, or record a payment on a project." />
      </div>
    );
  }
  return (
    <ul className="divide-y" data-testid="by-project">
      {rows.map((r) => (
        <li key={r.project_id}>
          <details className="group">
            <summary className="flex cursor-pointer list-none items-start gap-3 p-3 hover:bg-subcard sm:px-4 [&::-webkit-details-marker]:hidden">
              <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden />
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
                <div className="min-w-40 flex-1 basis-48">
                  <p className="text-sm leading-tight font-medium">{r.project}</p>
                  <p className="text-sm leading-tight text-muted-foreground">{r.client || "No client"} · contract {formatMoney(r.contract)}</p>
                </div>
                <div className="flex gap-5 text-sm sm:ml-auto sm:text-right">
                  <span>
                    <span className="block text-muted-foreground">Received</span>
                    <span className="font-medium tabular-nums text-status-green-fg">{formatMoney(r.received)}</span>
                  </span>
                  <span>
                    <span className="block text-muted-foreground">Balance due</span>
                    <span className="tabular-nums">{formatMoney(r.balance_due)}</span>
                  </span>
                  <span>
                    <span className="block text-muted-foreground">Profit</span>
                    <span className={cn("tabular-nums", r.profit < 0 && "font-medium text-status-red-fg")}>{formatMoney(r.profit)}</span>
                  </span>
                </div>
              </div>
            </summary>
            <div className="border-t bg-subcard p-3 sm:px-4">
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
