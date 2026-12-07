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
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { saveCompanyExpense } from "@/features/finances/actions";
import { saveExpense } from "../expenseActions";
import type { ExpenseRowView } from "../queries";
import { CATEGORY_LABELS, EXPENSE_CATEGORIES, expenseFormSchema, type ExpenseFormValues } from "../schemas";

const OPTIONS = EXPENSE_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }));

/** Add (expense null) or edit an expense. projectId null = a company expense. Mount only while open. */
export function ExpenseSheet({
  projectId,
  expense,
  today,
  onClose,
}: {
  projectId: string | null;
  expense: ExpenseRowView | null;
  today: string;
  onClose: () => void;
}) {
  const inFlight = useRef(false);
  const { register, control, handleSubmit, formState } = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: expense
      ? { category: expense.category as ExpenseFormValues["category"], description: expense.description ?? "", amount: expense.amount, spent_on: expense.spent_on }
      : { category: "travel", description: "", amount: undefined as unknown as number, spent_on: today },
  });

  async function onSubmit(v: ExpenseFormValues) {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const body = { ...v, description: v.description ?? "", expense_id: expense?.id ?? null };
      const res = projectId ? await saveExpense({ ...body, project_id: projectId }) : await saveCompanyExpense(body);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(expense ? "Expense saved" : "Expense added");
      onClose();
    } finally {
      inFlight.current = false;
    }
  }

  const busy = formState.isSubmitting;
  return (
    <Sheet open onOpenChange={(o) => !o && !busy && onClose()}>
      <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b p-4">
          <SheetTitle>{expense ? "Edit expense" : "Add expense"}</SheetTitle>
          <SheetDescription>{projectId ? "A cost for this wedding. It comes off your profit." : "A cost of running the studio (rent, software, equipment). It comes off your net."}</SheetDescription>
        </SheetHeader>
        <form id="expense-form" onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          <FormField label="Category" htmlFor="ex-cat" error={formState.errors.category?.message}>
            <Controller
              control={control}
              name="category"
              render={({ field }) => <OptionSelect id="ex-cat" value={field.value} onChange={field.onChange} options={OPTIONS} />}
            />
          </FormField>
          <FormField label="Amount" htmlFor="ex-amount" required error={formState.errors.amount?.message}>
            <MoneyInput id="ex-amount" {...register("amount", { valueAsNumber: true })} aria-invalid={!!formState.errors.amount} />
          </FormField>
          <FormField label="Date" htmlFor="ex-date" required error={formState.errors.spent_on?.message}>
            <Input id="ex-date" type="date" {...register("spent_on")} />
          </FormField>
          <FormField label="Note" htmlFor="ex-desc" hint="e.g. Cab to Udaipur (optional)" error={formState.errors.description?.message}>
            <Input id="ex-desc" maxLength={200} {...register("description")} />
          </FormField>
        </form>
        <SheetFooter className="flex-row justify-end border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="expense-form" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}
            {expense ? "Save expense" : "Add expense"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
