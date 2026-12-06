"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useRef } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/app/FormField";
import { MoneyInput } from "@/components/app/MoneyInput";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { updatePayoutAmount } from "../payoutActions";
import { payoutAmountFormSchema, type PayoutAmountValues } from "../schemas";

/** Change what a pending payout will pay. The slot's rate is untouched. Mount only while open. */
export function PayoutAmountDialog({
  projectId,
  payout,
  onClose,
}: {
  projectId: string;
  payout: { id: string; memberName: string; amount: number };
  onClose: () => void;
}) {
  const inFlight = useRef(false);
  const { register, handleSubmit, formState } = useForm<PayoutAmountValues>({
    resolver: zodResolver(payoutAmountFormSchema),
    defaultValues: { amount: payout.amount },
  });

  async function onSubmit(v: PayoutAmountValues) {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const res = await updatePayoutAmount({ project_id: projectId, id: payout.id, amount: v.amount });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Payout updated");
      onClose();
    } finally {
      inFlight.current = false;
    }
  }

  const busy = formState.isSubmitting;
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Payout for {payout.memberName}</DialogTitle>
          <DialogDescription>Only this payout changes. The crew slot&apos;s rate stays as it is.</DialogDescription>
        </DialogHeader>
        <form id="payout-form" onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate>
          <FormField label="Amount" htmlFor="po-amount" required error={formState.errors.amount?.message}>
            <MoneyInput id="po-amount" {...register("amount", { valueAsNumber: true })} aria-invalid={!!formState.errors.amount} />
          </FormField>
        </form>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="payout-form" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
