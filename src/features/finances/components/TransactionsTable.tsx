import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";
import { AmountChip } from "@/components/app/AmountChip";
import { EmptyState } from "@/components/app/EmptyState";
import { formatDate } from "@/lib/dates";
import { METHOD_LABELS } from "@/features/projects/money/schemas";
import { TX_LABELS, type Tx } from "../transactions";

const th = "px-2.5 py-2.5 text-left text-sm font-medium text-muted-foreground sm:px-4";
const td = "px-2.5 py-3 text-sm sm:px-4";

/** Money in, expenses and crew payouts in one list, newest first. */
export function TransactionsTable({ rows }: { rows: Tx[] }) {
  if (rows.length === 0) {
    return <EmptyState icon={ArrowLeftRight} title="No transactions in this period" description="Payments received, expenses and crew payouts show up here." />;
  }
  return (
    <div className="subcard relative overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b">
            <th className={th}>Transaction</th>
            <th className={`${th} hidden md:table-cell`}>Details</th>
            <th className={th}>Date</th>
            <th className={`${th} text-right`}>Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={`${r.type}-${r.id}`} data-testid="tx-row">
              <td className={td}>
                {r.project_id && r.project_name ? (
                  <Link href={`/app/projects/${r.project_id}/${r.type === "received" ? "payments" : "expenses"}`} className="block font-medium sm:max-w-64 sm:truncate hover:underline">{r.project_name}</Link>
                ) : (
                  <span className="block font-medium">Company</span>
                )}
                <span className="block text-muted-foreground sm:max-w-64 sm:truncate">{TX_LABELS[r.type]}{r.description ? ` · ${r.description}` : ""}</span>
              </td>
              <td className={`${td} hidden text-muted-foreground md:table-cell`}>
                {r.method ? (METHOD_LABELS[r.method] ?? r.method) : ""}
                {r.reference ? ` · ${r.reference}` : ""}
              </td>
              <td className={`${td} whitespace-nowrap`}>{formatDate(r.date)}</td>
              <td className={`${td} whitespace-nowrap text-right`}>
                <AmountChip value={r.amount} tone={r.type === "received" ? "in" : "out"} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
