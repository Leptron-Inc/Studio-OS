"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/app/FormField";
import { MoneyInput } from "@/components/app/MoneyInput";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/money";
import { recordReceipt } from "../actions";
import { keyFor } from "../idempotency";
import { METHOD_LABELS, PAYMENT_METHODS, receiptFormSchema, type ReceiptFormValues } from "../schemas";

const METHOD_OPTIONS = PAYMENT_METHODS.map((m) => ({ value: m, label: METHOD_LABELS[m] }));

/**
 * Mark money received (part payments are fine). Mount it only while it is open: each open
 * is a fresh form and a fresh idempotency key. A retry with the same details reuses the
 * key (so a lost response can't record it twice); changing amount/date/method makes a new one.
 */
export function MarkReceivedDialog({
  projectId,
  payment,
  today,
  onClose,
}: {
  projectId: string;
  payment: { id: string; name: string; balance: number };
  today: string;
  onClose: () => void;
}) {
  const keyRef = useRef<{ sig: string; key: string } | null>(null);
  const inFlight = useRef(false);
  const { register, control, handleSubmit, formState } = useForm<ReceiptFormValues>({
    resolver: zodResolver(receiptFormSchema(payment.balance, today)),
    defaultValues: { amount: payment.balance, received_on: today, method: "upi", reference: "" },
  });

  async function onSubmit(v: ReceiptFormValues) {
    if (inFlight.current) return; // double-click guard on top of the disabled button
    inFlight.current = true;
    try {
      keyRef.current = keyFor(keyRef.current, `${v.amount}|${v.received_on}|${v.method}`);
      const res = await recordReceipt({
        project_id: projectId,
        payment_id: payment.id,
        amount: v.amount,
        received_on: v.received_on,
        method: v.method,
        reference: v.reference,
        idempotency_key: keyRef.current.key,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.data.replayed ? "That receipt was already saved" : `${formatMoney(v.amount)} received`);
      onClose();
    } finally {
      inFlight.current = false;
    }
  }

  const busy = formState.isSubmitting;
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mark received · {payment.name}</DialogTitle>
          <DialogDescription>{formatMoney(payment.balance)} is still unpaid. A smaller amount is saved as a part payment.</DialogDescription>
        </DialogHeader>
        <form id="receipt-form" onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="flex flex-col gap-4">
          <FormField label="Amount received" htmlFor="rc-amount" required error={formState.errors.amount?.message}>
            <MoneyInput id="rc-amount" {...register("amount", { valueAsNumber: true })} aria-invalid={!!formState.errors.amount} />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Received on" htmlFor="rc-date" required error={formState.errors.received_on?.message}>
              <Input id="rc-date" type="date" max={today} {...register("received_on")} aria-invalid={!!formState.errors.received_on} />
            </FormField>
            <FormField label="Method" htmlFor="rc-method" error={formState.errors.method?.message}>
              <Controller
                control={control}
                name="method"
                render={({ field }) => <OptionSelect id="rc-method" value={field.value} onChange={field.onChange} options={METHOD_OPTIONS} />}
              />
            </FormField>
          </div>
          <FormField label="Reference" htmlFor="rc-ref" hint="UPI transaction ID, cheque number… (optional)" error={formState.errors.reference?.message}>
            <Input id="rc-ref" maxLength={80} {...register("reference")} />
          </FormField>
        </form>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="receipt-form" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}
            Save receipt
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
