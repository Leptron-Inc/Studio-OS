import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { METHOD_LABELS } from "@/features/projects/money/schemas";
import { TX_LABELS, type Tx } from "../transactions";

const GRID = "sm:grid sm:grid-cols-[minmax(0,2fr)_7rem_8rem] sm:items-center sm:gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_7rem_8rem]";
const HEAD = "text-sm font-medium text-muted-foreground";

/** Money in, expenses and crew payouts in one list, newest first. A card per row on phones, a table from 640px. Received is green, expenses are ink with a minus. */
export function TransactionsTable({ rows }: { rows: Tx[] }) {
  if (rows.length === 0) {
    return (
      <div className="[&>div]:rounded-none [&>div]:border-0">
        <EmptyState icon={ArrowLeftRight} title="No transactions in this period" description="Payments received, expenses and crew payouts show up here." />
      </div>
    );
  }
  return (
    <div className="border-t">
      <div className={cn("hidden border-b px-4 py-2.5", GRID)}>
        <span className={HEAD}>Transaction</span>
        <span className={cn(HEAD, "hidden md:block")}>Details</span>
        <span className={HEAD}>Date</span>
        <span className={cn(HEAD, "text-right")}>Amount</span>
      </div>
      <ul className="divide-y">
        {rows.map((r) => {
          const detail = `${r.method ? (METHOD_LABELS[r.method] ?? r.method) : ""}${r.reference ? ` · ${r.reference}` : ""}`.replace(/^ · /, "");
          return (
            <li key={`${r.type}-${r.id}`} data-testid="tx-row" className={cn("flex flex-wrap items-start justify-between gap-x-3 gap-y-1 px-3 py-3 sm:px-4", GRID)}>
              <div className="min-w-0 basis-full sm:basis-auto">
                {r.project_id && r.project_name ? (
                  <Link href={`/app/projects/${r.project_id}/${r.type === "received" ? "payments" : "expenses"}`} className="block text-sm leading-tight font-medium hover:underline">{r.project_name}</Link>
                ) : (
                  <span className="block text-sm leading-tight font-medium">Company</span>
                )}
                <span className="block text-sm leading-tight text-muted-foreground">{TX_LABELS[r.type]}{r.description ? ` · ${r.description}` : ""}</span>
              </div>
              <span className="hidden text-sm text-muted-foreground md:block">{detail}</span>
              <span className="text-sm whitespace-nowrap text-muted-foreground sm:text-foreground">{formatDate(r.date)}{detail && <span className="md:hidden"> · {detail}</span>}</span>
              <span className={cn("text-sm font-medium whitespace-nowrap tabular-nums sm:text-right", r.type === "received" ? "text-status-green-fg" : "")}>
                {r.type === "received" ? "" : "-"}
                {formatMoney(r.amount)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
