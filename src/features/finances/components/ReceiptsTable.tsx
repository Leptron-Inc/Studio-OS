import Link from "next/link";
import { Wallet } from "lucide-react";
import { AmountChip } from "@/components/app/AmountChip";
import { formatDate } from "@/lib/dates";
import { METHOD_LABELS } from "@/features/projects/money/schemas";
import type { ReceiptTx } from "../queries";

const th = "px-2.5 py-2.5 text-left text-sm font-medium text-muted-foreground sm:px-4";
const td = "px-2.5 py-3 text-sm sm:px-4";

/** Money received, newest first: white rows inside the grey card. */
export function ReceiptsTable({ rows }: { rows: ReceiptTx[] }) {
  if (rows.length === 0) {
    return (
      <p className="subcard flex items-center gap-3 p-4 text-sm text-muted-foreground">
        <Wallet className="size-4 shrink-0" aria-hidden />
        No money received in this period.
      </p>
    );
  }
  return (
    <div className="subcard relative overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b">
            <th className={th}>Transaction</th>
            <th className={`${th} hidden md:table-cell`}>Method</th>
            <th className={th}>Date</th>
            <th className={`${th} text-right`}>Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.id} data-testid="receipt-row">
              <td className={td}>
                <Link href={`/app/projects/${r.project_id}/payments`} className="block font-medium sm:max-w-64 sm:truncate hover:underline">
                  {r.project_name}
                </Link>
                <span className="block text-muted-foreground sm:truncate">{r.payment_name}</span>
              </td>
              <td className={`${td} hidden text-muted-foreground md:table-cell`}>
                {METHOD_LABELS[r.method] ?? r.method}
                {r.reference ? ` · ${r.reference}` : ""}
              </td>
              <td className={`${td} whitespace-nowrap`}>{formatDate(r.received_on)}</td>
              <td className={`${td} whitespace-nowrap text-right`}>
                <AmountChip value={r.amount} tone="in" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
