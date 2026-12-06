"use client";

import { AlertTriangle, HandCoins, Pencil, Receipt, TriangleAlert, Wallet } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/app/EmptyState";
import { Money } from "@/components/app/Money";
import { formatMoney } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardHeader, CardTitle } from "@/components/ui/card";
import { StatTile } from "@/components/app/StatTile";
import type { PaymentsTabData, ReceiptRow } from "../queries";
import { scheduleDifference } from "../schedule";
import { EditScheduleSheet } from "./EditScheduleSheet";
import { MarkReceivedDialog } from "./MarkReceivedDialog";
import { PaymentRow } from "./PaymentRow";
import { ReceiptsLedger } from "./ReceiptsLedger";
import { ProfitCard } from "./ProfitCard";
import { VoidReceiptDialog } from "./VoidReceiptDialog";

/** Payments tab: totals, the schedule with its actions, and the profit card. */
export function PaymentsPanel({ data }: { data: PaymentsTabData }) {
  const { projectId, total, payments, finance, today, hasUpi } = data;
  const [editing, setEditing] = useState(false);
  const [receiving, setReceiving] = useState<string | null>(null);
  const [voiding, setVoiding] = useState<{ receipt: ReceiptRow; paymentName: string } | null>(null);

  const off = scheduleDifference(total, payments.map((p) => p.amount)); // positive = schedule short
  const receivingRow = payments.find((p) => p.id === receiving);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={Receipt} label="Project amount" value={formatMoney(total)} />
        <StatTile icon={Wallet} label="Received" value={formatMoney(finance.received)} />
        <StatTile icon={HandCoins} label="Balance due" value={formatMoney(finance.balance_due)} />
        <StatTile icon={TriangleAlert} label="Overdue" value={formatMoney(finance.overdue)} danger={finance.overdue > 0} />
      </div>

      {payments.length > 0 && off !== 0 && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-status-amber px-4 py-3 text-sm text-status-amber-fg">
          <span className="flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            The schedule is <Money value={Math.abs(off)} /> {off > 0 ? "short of" : "over"} the project amount.
          </span>
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            Fix schedule
          </Button>
        </div>
      )}

      {payments.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No payment schedule yet"
          description={total > 0 ? "Split the project amount into instalments, then mark money received as it arrives." : "Set the project amount first (Edit project), then split it into instalments."}
        >
          {total > 0 && <Button onClick={() => setEditing(true)}>Set up schedule</Button>}
        </EmptyState>
      ) : (
        <Card className="gap-3">
          <CardHeader>
            <CardTitle>
              Payment schedule <span className="font-normal text-muted-foreground">· {payments.length}</span>
            </CardTitle>
            <CardAction>
              <Button variant="outline" onClick={() => setEditing(true)}>
                <Pencil />
                Edit schedule
              </Button>
            </CardAction>
          </CardHeader>
          <div className="subcard overflow-hidden">
          <ul className="divide-y" aria-label="Payment schedule">
            {payments.map((p) => (
              <PaymentRow
                key={p.id}
                payment={p}
                onMarkReceived={() => setReceiving(p.id)}
                onVoid={(receipt) => setVoiding({ receipt, paymentName: p.name })}
              />
            ))}
          </ul>
          </div>
          {!hasUpi && (
            <p className="px-1 text-xs text-muted-foreground">
              Add your UPI ID in Settings → Studio so WhatsApp reminders include a pay link.
            </p>
          )}
        </Card>
      )}

      <ReceiptsLedger payments={payments} onVoid={(receipt, paymentName) => setVoiding({ receipt, paymentName })} />

      <ProfitCard finance={finance} />

      {editing && <EditScheduleSheet projectId={projectId} total={total} payments={payments} onClose={() => setEditing(false)} />}
      {receivingRow && (
        <MarkReceivedDialog
          key={receivingRow.id}
          projectId={projectId}
          payment={{ id: receivingRow.id, name: receivingRow.name, balance: receivingRow.balance }}
          today={today}
          onClose={() => setReceiving(null)}
        />
      )}
      {voiding && (
        <VoidReceiptDialog
          key={voiding.receipt.id}
          projectId={projectId}
          receipt={voiding.receipt}
          paymentName={voiding.paymentName}
          onClose={() => setVoiding(null)}
        />
      )}
    </div>
  );
}
