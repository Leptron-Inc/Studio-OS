"use client";

import { Building2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { EmptyState } from "@/components/app/EmptyState";
import { Button } from "@/components/ui/button";
import { ExpenseSheet } from "@/features/projects/money/components/ExpenseSheet";
import { CATEGORY_LABELS } from "@/features/projects/money/schemas";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { deleteCompanyExpense } from "../actions";
import type { CompanyExpense } from "../queries";

/** Studio-level expenses (no project): rent, software, equipment. Add, edit and delete. */
export function CompanyExpensesPanel({ rows, today }: { rows: CompanyExpense[]; today: string }) {
  const [sheet, setSheet] = useState<{ expense: CompanyExpense | null } | null>(null);
  const [del, setDel] = useState<CompanyExpense | null>(null);
  const [pending, start] = useTransition();

  const toView = (e: CompanyExpense) => ({ id: e.id, category: e.category, description: e.description, amount: e.amount, spent_on: e.date });
  const add = (
    <Button onClick={() => setSheet({ expense: null })}>
      <Plus />
      Add company expense
    </Button>
  );
  return (
    <div className="flex flex-col">
      <div className="flex justify-end px-3 pb-3 sm:px-4">{rows.length > 0 && add}</div>
      {rows.length === 0 ? (
        <div className="[&>div]:rounded-none [&>div]:border-0"><EmptyState icon={Building2} title="No company expenses in this period" description="Rent, software, equipment: costs that aren't tied to one wedding.">
          {add}
        </EmptyState></div>
      ) : (
        <ul className="divide-y border-t" data-testid="company-expenses">
          {rows.map((e) => (
            <li key={e.id} className="flex items-center gap-3 p-3 sm:px-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-tight font-medium">{CATEGORY_LABELS[e.category] ?? e.category}</p>
                <p className="text-sm leading-tight text-muted-foreground">{formatDate(e.date)}{e.description ? ` · ${e.description}` : ""}</p>
              </div>
              <span className="text-sm font-medium whitespace-nowrap tabular-nums">-{formatMoney(e.amount)}</span>
              <Button variant="ghost" size="icon-sm" aria-label={`Edit ${CATEGORY_LABELS[e.category] ?? e.category} expense`} onClick={() => setSheet({ expense: e })}>
                <Pencil />
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label={`Delete ${CATEGORY_LABELS[e.category] ?? e.category} expense`} onClick={() => setDel(e)}>
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {sheet && <ExpenseSheet projectId={null} expense={sheet.expense ? toView(sheet.expense) : null} today={today} onClose={() => setSheet(null)} />}
      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        title="Delete this expense?"
        description="It will no longer count towards your net. This can't be undone."
        confirmLabel="Delete expense"
        confirmVariant="destructive"
        onConfirm={() => {
          const target = del;
          setDel(null);
          if (!target) return;
          start(async () => {
            const res = await deleteCompanyExpense({ id: target.id });
            if (res.ok) toast.success("Expense deleted");
            else toast.error(res.error);
          });
        }}
      />
      {pending && <span className="sr-only">Working…</span>}
    </div>
  );
}
