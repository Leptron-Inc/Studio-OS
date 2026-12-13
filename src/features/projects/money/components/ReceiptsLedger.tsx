"use client";

import { AmountChip } from "@/components/app/AmountChip";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import type { PaymentRowView, ReceiptRow } from "../queries";
import { METHOD_LABELS } from "../schemas";

const th = "px-2.5 py-2.5 text-left text-sm font-medium text-muted-foreground sm:px-4";
const td = "px-2.5 py-3 text-sm sm:px-4";

/** Every receipt on this project in one transactions-style table (newest first). Void keeps the row, struck through. */
export function ReceiptsLedger({ payments, onVoid }: { payments: PaymentRowView[]; onVoid: (receipt: ReceiptRow, paymentName: string) => void }) {
  const rows = payments
    .flatMap((p) => p.receipts.map((r) => ({ r, name: p.name })))
    .sort((a, b) => b.r.received_on.localeCompare(a.r.received_on) || b.r.created_at.localeCompare(a.r.created_at));
  if (rows.length === 0) return null;
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle>
          Receipts <span className="font-normal text-muted-foreground">· {rows.filter((x) => !x.r.voided_at).length}</span>
        </CardTitle>
      </CardHeader>
      <div className="relative overflow-x-auto rounded-subcard border">
        <table className="w-full" aria-label="Receipts">
          <thead>
            <tr className="border-b">
              <th className={th}>Transaction</th>
              <th className={`${th} hidden md:table-cell`}>Method</th>
              <th className={th}>Date</th>
              <th className={`${th} text-right`}>Amount</th>
              <th className={`${th} text-right`}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map(({ r, name }) => (
              <tr key={r.id} data-testid="receipt-row" className={r.voided_at ? "text-muted-foreground" : undefined}>
                <td className={`${td} font-medium ${r.voided_at ? "line-through" : ""}`}>{name}</td>
                <td className={`${td} hidden md:table-cell`}>
                  {METHOD_LABELS[r.method] ?? r.method}
                  {r.reference ? ` · ${r.reference}` : ""}
                </td>
                <td className={`${td} sm:whitespace-nowrap`}>{formatDate(r.received_on)}</td>
                <td className={`${td} text-right`}>
                  <AmountChip value={r.amount} tone={r.voided_at ? "neutral" : "in"} className={r.voided_at ? "line-through" : undefined} />
                </td>
                <td className={`${td} text-right`}>
                  {r.voided_at ? (
                    <span className="text-xs">Void: {r.void_reason}</span>
                  ) : (
                    <Button variant="ghost" size="sm" onClick={() => onVoid(r, name)}>
                      Void
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
