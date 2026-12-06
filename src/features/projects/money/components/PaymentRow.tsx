"use client";

import { ChevronDown, HandCoins } from "lucide-react";
import { useState } from "react";
import { Money } from "@/components/app/Money";
import { StatusBadge } from "@/components/app/StatusBadge";
import { WhatsAppButton } from "@/components/app/WhatsAppButton";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { PaymentRowView, ReceiptRow } from "../queries";
import { METHOD_LABELS } from "../schemas";

/** One instalment: amount, status, due date (red when overdue), actions, and its receipts. */
export function PaymentRow({
  payment: p,
  onMarkReceived,
  onVoid,
}: {
  payment: PaymentRowView;
  onMarkReceived: () => void;
  onVoid: (receipt: ReceiptRow) => void;
}) {
  const [open, setOpen] = useState(false);
  const canReceive = p.balance > 0 && p.status !== "waived";
  const pct = p.amount > 0 ? Math.min(100, Math.round((p.paid_amount / p.amount) * 100)) : 0;
  const live = p.receipts.filter((r) => !r.voided_at).length;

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
        {p.receipts.length > 0 && (
          <Button variant="ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            Receipts ({live})
            <ChevronDown className={cn("transition-transform", open && "rotate-180")} />
          </Button>
        )}
      </div>

      {open && (
        <ul className="flex flex-col divide-y rounded-lg border text-sm">
          {p.receipts.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
              <div className={cn("min-w-0", r.voided_at && "text-muted-foreground line-through")}>
                <span className="font-medium tabular-nums">
                  <Money value={r.amount} />
                </span>{" "}
                · {formatDate(r.received_on)} · {METHOD_LABELS[r.method] ?? r.method}
                {r.reference ? ` · ${r.reference}` : ""}
              </div>
              {r.voided_at ? (
                <span className="text-xs text-muted-foreground">Void: {r.void_reason}</span>
              ) : (
                <Button variant="ghost" size="sm" onClick={() => onVoid(r)}>
                  Void
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
