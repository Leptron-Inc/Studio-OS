"use client";

import { AlertTriangle, Info, Pencil, Plus, Receipt, Sparkles, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { EmptyState } from "@/components/app/EmptyState";
import { Money } from "@/components/app/Money";
import { StatusBadge } from "@/components/app/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AmountChip } from "@/components/app/AmountChip";
import { RingChart } from "@/features/finances/components/RingChart";
import { categoryTotals, ringSegments } from "@/features/finances/ring";
import { useCrewTransition } from "@/features/projects/crew/useCrewTransition";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { deleteExpense } from "../expenseActions";
import { createSuggestedPayouts, deletePayout, setPayoutPaid } from "../payoutActions";
import { totalAmount } from "../payouts";
import type { ExpenseRowView, ExpensesTabData, PayoutRowView } from "../queries";
import { CATEGORY_LABELS } from "../schemas";
import { ExpenseSheet } from "./ExpenseSheet";
import { PayoutAmountDialog } from "./PayoutAmountDialog";
import { ProfitCard } from "./ProfitCard";

/** Expenses & payouts tab: profit, this wedding's expenses, and crew payouts. */
export function ExpensesPanel({ data }: { data: ExpensesTabData }) {
  const { projectId, today, expenses, payouts, suggestions, finance } = data;
  const { pending, run } = useCrewTransition();
  const [sheet, setSheet] = useState<{ expense: ExpenseRowView | null } | null>(null);
  const [delExpense, setDelExpense] = useState<ExpenseRowView | null>(null);
  const [editPayout, setEditPayout] = useState<PayoutRowView | null>(null);
  const [delPayout, setDelPayout] = useState<PayoutRowView | null>(null);

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
    run(async () => {
      const res = await fn();
      if (!res.ok) toast.error(res.error ?? "Something went wrong");
      else toast.success(success);
    });

  return (
    <div className="flex flex-col gap-4">
      <ProfitCard finance={finance} />

      <Card>
        <CardContent className="gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium text-muted-foreground">Expenses by category</span>
            <span className="text-2xl font-medium tracking-tight tabular-nums">{formatMoney(totalAmount(expenses))}</span>
          </div>
          <RingChart
            segments={ringSegments(categoryTotals(expenses.map((e) => ({ category: e.category, amount: e.amount }))))}
            total={totalAmount(expenses)}
            labelFor={(k) => (k === "everything_else" ? "Everything else" : (CATEGORY_LABELS[k] ?? k))}
            emptyText="No expenses yet. The chart fills in as you add them."
          />
        </CardContent>
      </Card>

      <Card className="gap-3">
        <CardHeader>
          <CardTitle>
            Expenses <span className="font-normal text-muted-foreground">· <Money value={totalAmount(expenses)} /></span>
          </CardTitle>
          <CardAction>
            <Button onClick={() => setSheet({ expense: null })}>
              <Plus />
              Add expense
            </Button>
          </CardAction>
        </CardHeader>
        {expenses.length === 0 ? (
          <div>
            <EmptyState icon={Receipt} title="No expenses yet" description="Travel, food, albums… anything this wedding costs you.">
              <Button onClick={() => setSheet({ expense: null })}>Add expense</Button>
            </EmptyState>
          </div>
        ) : (
          <div className="overflow-hidden rounded-subcard border">
          <ul className="divide-y" aria-label="Expenses">
            {expenses.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 p-4" data-testid="expense-row">
                <div className="min-w-0">
                  <p className="font-medium">{CATEGORY_LABELS[e.category] ?? e.category}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(e.spent_on)}
                    {e.description ? ` · ${e.description}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <AmountChip value={e.amount} className="mr-2" />
                  <Button variant="ghost" size="icon" aria-label={`Edit expense ${e.description ?? CATEGORY_LABELS[e.category]}`} onClick={() => setSheet({ expense: e })}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete expense ${e.description ?? CATEGORY_LABELS[e.category]}`} onClick={() => setDelExpense(e)}>
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          </div>
        )}
      </Card>

      <Card className="gap-3">
        <CardHeader>
          <CardTitle>
            Crew payouts <span className="font-normal text-muted-foreground">· <Money value={totalAmount(payouts)} /></span>
          </CardTitle>
        </CardHeader>

        {suggestions.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 subcard px-4 py-3 text-sm">
            <span className="flex items-center gap-2">
              <Sparkles className="size-4 shrink-0 text-primary" />
              {suggestions.length} assigned crew slot{suggestions.length === 1 ? "" : "s"} without a payout,{" "}
              {formatMoney(totalAmount(suggestions))} at the slot rates.
            </span>
            <Button disabled={pending} onClick={() => act(() => createSuggestedPayouts({ project_id: projectId }), "Payouts created")}>
              Create payouts
            </Button>
          </div>
        )}

        {payouts.length === 0 ? (
          <div>
            <EmptyState icon={Users} title="No crew payouts yet" description="Assign crew with a rate on the Crew tab, then create payouts here.">
              {suggestions.length > 0 && (
                <Button disabled={pending} onClick={() => act(() => createSuggestedPayouts({ project_id: projectId }), "Payouts created")}>
                  Create payouts
                </Button>
              )}
            </EmptyState>
          </div>
        ) : (
          <div className="overflow-hidden rounded-subcard border">
          <ul className="divide-y" aria-label="Crew payouts">
            {payouts.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 p-4" data-testid="payout-row">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{p.memberName}</p>
                      <StatusBadge status={p.status} />
                    </div>
                    {p.description && <p className="text-sm text-muted-foreground">{p.description}</p>}
                    {p.paid_at && <p className="text-xs text-muted-foreground">Paid {formatDate(p.paid_at)}</p>}
                  </div>
                  <AmountChip value={p.amount} />
                </div>
                <PayoutFlagNote p={p} />
                <div className="flex flex-wrap gap-2">
                  {p.status === "pending" ? (
                    <>
                      <Button disabled={pending} onClick={() => act(() => setPayoutPaid({ project_id: projectId, id: p.id, paid: true }), "Marked paid")}>
                        Mark paid
                      </Button>
                      <Button variant="outline" onClick={() => setEditPayout(p)}>
                        Edit amount
                      </Button>
                      <Button variant="ghost" onClick={() => setDelPayout(p)}>
                        <Trash2 />
                        Remove
                      </Button>
                    </>
                  ) : (
                    <Button variant="outline" disabled={pending} onClick={() => act(() => setPayoutPaid({ project_id: projectId, id: p.id, paid: false }), "Marked unpaid")}>
                      Mark unpaid
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          </div>
        )}
      </Card>

      {sheet && <ExpenseSheet projectId={projectId} expense={sheet.expense} today={today} onClose={() => setSheet(null)} />}
      {editPayout && <PayoutAmountDialog projectId={projectId} payout={editPayout} onClose={() => setEditPayout(null)} />}
      <ConfirmDialog
        open={!!delExpense}
        onOpenChange={(o) => !o && setDelExpense(null)}
        title="Delete this expense?"
        description={delExpense ? `${formatMoney(delExpense.amount)} will come off the costs and your profit goes up by that much.` : undefined}
        onConfirm={() => delExpense && act(() => deleteExpense({ project_id: projectId, id: delExpense.id }), "Expense deleted")}
      />
      <ConfirmDialog
        open={!!delPayout}
        onOpenChange={(o) => !o && setDelPayout(null)}
        title="Remove this payout?"
        description={delPayout ? `${delPayout.memberName}'s ${formatMoney(delPayout.amount)} payout is removed. You can create it again from the slot rate.` : undefined}
        confirmLabel="Remove"
        onConfirm={() => delPayout && act(() => deletePayout({ project_id: projectId, id: delPayout.id }), "Payout removed")}
      />
    </div>
  );
}

/** The stale-payout flag: the money record never changes by itself, so we say what changed around it. */
function PayoutFlagNote({ p }: { p: PayoutRowView }) {
  if (!p.flag) return null;
  const f = p.flag;
  const reassigned = f.kind === "reassigned";
  return (
    <p
      role={reassigned ? "alert" : undefined}
      className={cn(
        "flex items-start gap-2 rounded-lg px-3 py-2 text-sm",
        reassigned ? "bg-status-amber text-status-amber-fg" : "bg-muted text-muted-foreground",
      )}
      data-testid="payout-flag"
    >
      {reassigned ? <AlertTriangle className="mt-0.5 size-4 shrink-0" /> : <Info className="mt-0.5 size-4 shrink-0" />}
      <span>
        {f.kind === "reassigned" &&
          (p.nowMemberName
            ? `This slot is now assigned to ${p.nowMemberName}. This payout still goes to ${p.memberName}: ${p.status === "pending" ? "remove it if it's no longer owed, and create one for the new person." : "it was already paid."}`
            : `This slot has no one assigned now. This payout still goes to ${p.memberName}.`)}
        {f.kind === "slot_removed" && "The crew slot was removed. This payout is kept as it was."}
        {f.kind === "rate_changed" && `The slot rate is now ${formatMoney(f.nowRate)}. This payout keeps ${formatMoney(p.amount)}; use Edit amount to change it.`}
      </span>
    </p>
  );
}
