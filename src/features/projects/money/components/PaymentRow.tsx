"use client";

import { HandCoins } from "lucide-react";
import { Money } from "@/components/app/Money";
import { StatusBadge } from "@/components/app/StatusBadge";
import { WhatsAppButton } from "@/components/app/WhatsAppButton";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { PaymentRowView } from "../queries";

/** One instalment: amount, status, due date (red when overdue), actions, (receipts are listed in the Receipts table below). */
export function PaymentRow({
  payment: p,
  onMarkReceived,
}: {
  payment: PaymentRowView;
  onMarkReceived: () => void;
}) {
  const canReceive = p.balance > 0 && p.status !== "waived";
  const pct = p.amount > 0 ? Math.min(100, Math.round((p.paid_amount / p.amount) * 100)) : 0;

  return (
    <li className={cn("flex flex-col gap-3 p-4", p.overdue && "bg-status-red/40")} data-testid="payment-row">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium">{p.name}</h3>
            <StatusBadge status={p.overdue ? "overdue" : p.status} />
          </div>
          <p className={cn("mt-0.5 text-sm", p.overdue ? "font-medium text-status-red-fg" : "text-muted-foreground")}>
            {p.due_date ? `${p.overdue ? "Overdue since" : "Due"} ${formatDate(p.due_date)}` : "No due date"}
          </p>
        </div>
        <p className="text-lg font-semibold tabular-nums" data-testid="payment-amount">
          <Money value={p.amount} />
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-sm text-muted-foreground">
          Received <Money value={p.paid_amount} className="text-foreground" /> · Balance{" "}
          <Money value={p.balance} className={cn(p.overdue ? "font-medium text-status-red-fg" : "text-foreground")} />
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {canReceive && (
          <Button onClick={onMarkReceived}>
            <HandCoins />
            Mark received
          </Button>
        )}
        {canReceive && (
          <WhatsAppButton href={p.reminderHref} disabledReason={p.reminderDisabledReason}>
            Remind on WhatsApp
          </WhatsAppButton>
        )}
      </div>
    </li>
  );
}
