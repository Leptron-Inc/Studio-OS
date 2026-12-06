"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useRef } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/app/FormField";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { formatMoney } from "@/lib/money";
import { voidReceipt } from "../actions";
import { voidFormSchema } from "../schemas";
import type { z } from "zod";

type Values = z.input<typeof voidFormSchema>;

/** Receipts are never deleted: voiding keeps the row (struck through, with the reason) and brings the balance back. */
export function VoidReceiptDialog({
  projectId,
  receipt,
  paymentName,
  onClose,
}: {
  projectId: string;
  receipt: { id: string; amount: number };
  paymentName: string;
  onClose: () => void;
}) {
  const inFlight = useRef(false);
  const { register, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(voidFormSchema), defaultValues: { reason: "" } });

  async function onSubmit(v: Values) {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const res = await voidReceipt({ project_id: projectId, receipt_id: receipt.id, reason: v.reason });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Receipt voided");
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
          <DialogTitle>Void this receipt?</DialogTitle>
          <DialogDescription>
            {formatMoney(receipt.amount)} on {paymentName} will count as not received. It stays in the history, marked void.
          </DialogDescription>
        </DialogHeader>
        <form id="void-form" onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate>
          <FormField label="Reason" htmlFor="void-reason" required error={formState.errors.reason?.message}>
            <Textarea id="void-reason" rows={3} maxLength={200} placeholder="e.g. Entered twice, cheque bounced" {...register("reason")} aria-invalid={!!formState.errors.reason} />
          </FormField>
        </form>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Keep it
          </Button>
          <Button type="submit" form="void-form" variant="destructive" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}
            Void receipt
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
