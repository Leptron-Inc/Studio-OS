"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { useRef } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/app/FormField";
import { MoneyInput } from "@/components/app/MoneyInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { savePaymentSchedule } from "../actions";
import type { PaymentRowView } from "../queries";
import { scheduleFormSchema, type ScheduleFormValues } from "../schemas";
import { defaultSchedule, isRupees, MAX_INSTALMENTS, scheduleDifference, validateSchedule } from "../schedule";

type Row = ScheduleFormValues["rows"][number];
const blank = (): Row => ({ id: null, name: "", amount: 0, due_date: "", paid: 0, has_receipts: false });

/**
 * Add, remove and edit instalments. Save stays off until the rows total the project amount;
 * the banner says by how much they are off. Instalments with receipts can't be removed or cut
 * below what's received. Mount only while open.
 */
export function EditScheduleSheet({
  projectId,
  total,
  payments,
  onClose,
}: {
  projectId: string;
  total: number;
  payments: PaymentRowView[];
  onClose: () => void;
}) {
  const inFlight = useRef(false);
  const initial: Row[] =
    payments.length > 0
      ? payments.map((p) => ({ id: p.id, name: p.name, amount: p.amount, due_date: p.due_date ?? "", paid: p.paid_amount, has_receipts: p.receipts.length > 0 }))
      : defaultSchedule(total).map((r) => ({ ...blank(), ...r }));
  const { register, control, handleSubmit, setValue, formState } = useForm<ScheduleFormValues>({
    resolver: zodResolver(scheduleFormSchema),
    defaultValues: { rows: initial.length ? initial : [blank()] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "rows" });
  const rows = useWatch({ control, name: "rows" });

  const amounts = (rows ?? []).map((r) => r?.amount);
  const allWhole = amounts.length > 0 && amounts.every(isRupees);
  const diff = allWhole ? scheduleDifference(total, amounts as number[]) : null;
  const check = validateSchedule(total, (rows ?? []).map((r) => ({ name: r?.name ?? "", amount: r?.amount as number, paid: r?.paid })));

  async function onSubmit(v: ScheduleFormValues) {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const res = await savePaymentSchedule({
        project_id: projectId,
        rows: v.rows.map((r) => ({ id: r.id, name: r.name, amount: r.amount, due_date: r.due_date })),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Schedule saved");
      onClose();
    } finally {
      inFlight.current = false;
    }
  }

  const busy = formState.isSubmitting;
  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()}>
      <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-xl">
        <SheetHeader className="border-b p-4">
          <SheetTitle>Edit payment schedule</SheetTitle>
          <SheetDescription>Instalments must add up to the project amount, {formatMoney(total)}.</SheetDescription>
        </SheetHeader>
        <form id="schedule-form" onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          {fields.map((f, i) => {
            const locked = rows?.[i]?.has_receipts ?? false;
            const e = formState.errors.rows?.[i];
            return (
              <div key={f.id} className="flex flex-col gap-3 rounded-xl border p-3">
                <div className="grid grid-cols-2 gap-3">
                  <FormField label="Name" htmlFor={`sc-name-${i}`} error={e?.name?.message} className="col-span-2">
                    <Input id={`sc-name-${i}`} placeholder="e.g. Advance" {...register(`rows.${i}.name`)} aria-invalid={!!e?.name} />
                  </FormField>
                  <FormField
                    label="Amount"
                    htmlFor={`sc-amount-${i}`}
                    error={e?.amount?.message}
                    hint={rows?.[i]?.paid ? `${formatMoney(rows[i].paid)} already received` : undefined}
                  >
                    <MoneyInput id={`sc-amount-${i}`} min={rows?.[i]?.paid ?? 0} {...register(`rows.${i}.amount`, { valueAsNumber: true })} aria-invalid={!!e?.amount} />
                  </FormField>
                  <FormField label="Due date" htmlFor={`sc-due-${i}`} error={e?.due_date?.message}>
                    <Input id={`sc-due-${i}`} type="date" {...register(`rows.${i}.due_date`)} />
                  </FormField>
                </div>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={locked || fields.length === 1}
                    title={locked ? "Has payment history, so it can't be removed" : undefined}
                    onClick={() => remove(i)}
                  >
                    <Trash2 />
                    Remove
                  </Button>
                </div>
              </div>
            );
          })}
          <Button type="button" variant="outline" disabled={fields.length >= MAX_INSTALMENTS} onClick={() => append(blank())}>
            <Plus />
            Add instalment
          </Button>
        </form>
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "border-t px-4 py-2.5 text-sm",
            check.ok ? "bg-status-green text-status-green-fg" : "bg-status-amber text-status-amber-fg",
          )}
        >
          {check.ok ? (
            <>Adds up to {formatMoney(total)}.</>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{check.error}.</span>
              {diff !== null && diff !== 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const last = (rows?.length ?? 1) - 1;
                    setValue(`rows.${last}.amount`, (rows?.[last]?.amount ?? 0) + diff, { shouldDirty: true, shouldValidate: true });
                  }}
                >
                  Put {formatMoney(Math.abs(diff))} {diff > 0 ? "on" : "off"} the last one
                </Button>
              )}
            </div>
          )}
        </div>
        <SheetFooter className="flex-row justify-end border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="schedule-form" disabled={busy || !check.ok}>
            {busy && <Loader2 className="animate-spin" />}
            Save schedule
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
