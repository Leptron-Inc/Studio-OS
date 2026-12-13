import { StatusBadge } from "@/components/app/StatusBadge";
import { formatDate } from "@/lib/dates";
import { isOverdue } from "../overdue";
import type { DeliverableRow } from "../queries";
import { DeliverableStatusSelect } from "./DeliverableStatusSelect";

/** Crew view: only deliverables assigned to them (the database returns nothing else). Status only; no gallery, no visibility, no money. */
export function MyDeliverables({ rows, today }: { rows: DeliverableRow[]; today: string }) {
  return (
    <ul className="grid items-start gap-3 md:grid-cols-2">
      {rows.map((r) => (
        <li key={r.id} className="table-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium">{r.name}</p>
              {r.spec && <p className="text-sm text-muted-foreground">{r.spec}</p>}
              <p className="mt-1 text-sm text-muted-foreground">{r.project_name}</p>
            </div>
            {isOverdue(r, today) && <StatusBadge status="overdue" />}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <div className="w-40">
              <DeliverableStatusSelect id={r.id} status={r.status} />
            </div>
            <span className="text-sm text-muted-foreground tabular-nums">Due {formatDate(r.due_date)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
