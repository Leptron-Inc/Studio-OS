"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { deleteDeliverable } from "../actions";
import type { DeliverableRow as Row } from "../queries";
import type { Member } from "./AssigneeSelect";
import { BulkBar } from "./BulkBar";
import { DeliverableRow, ROW_GRID, ROW_GRID_NO_PROJECT } from "./DeliverableRow";

const HEAD = "text-sm font-medium text-muted-foreground";

/** White rows inside a grey card, with a checkbox column and bulk actions. Owner/manager only. */
export function DeliverablesTable({ rows, members, today, showProject }: { rows: Row[]; members: Member[]; today: string; showProject: boolean }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<Row | null>(null);
  const visibleIds = rows.map((r) => r.id);
  const picked = visibleIds.filter((id) => selected.has(id));
  const allOn = rows.length > 0 && picked.length === rows.length;

  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  return (
    <>
      <div className="rounded-card bg-card p-1">
        <div className="subcard overflow-hidden">
          <div className={`hidden border-b px-3 py-2.5 ${showProject ? ROW_GRID : ROW_GRID_NO_PROJECT}`}>
            <input
              type="checkbox"
              checked={allOn}
              onChange={(e) => setSelected(e.target.checked ? new Set(visibleIds) : new Set())}
              aria-label="Select all on this page"
              className="size-4 rounded accent-primary"
            />
            {showProject && <span className={HEAD}>Project</span>}
            <span className={HEAD}>Deliverable</span>
            <span className={HEAD}>Assigned to</span>
            <span className={HEAD}>Status</span>
            <span className={HEAD}>Due</span>
            <span className={HEAD}>Gallery link</span>
            <span className={HEAD}>Client</span>
            {!showProject && <span />}
          </div>
          <label className="flex items-center gap-2 border-b px-3 py-2 text-sm text-muted-foreground xl:hidden">
            <input type="checkbox" checked={allOn} onChange={(e) => setSelected(e.target.checked ? new Set(visibleIds) : new Set())} className="size-4 rounded accent-primary" />
            Select all on this page
          </label>
          <ul className="divide-y">
            {rows.map((r) => (
              <DeliverableRow
                key={r.id}
                row={r}
                members={members}
                today={today}
                selected={selected.has(r.id)}
                onSelect={(on) => toggle(r.id, on)}
                showProject={showProject}
                onDelete={showProject ? undefined : () => setDeleting(r)}
              />
            ))}
          </ul>
        </div>
      </div>
      {picked.length > 0 && (
        <BulkBar
          ids={picked}
          members={members}
          onClear={() => setSelected(new Set())}
          onDone={(updated) => {
            // Rows that were updated leave the selection; skipped ones stay selected.
            setSelected((prev) => new Set([...prev].filter((id) => !updated.includes(id))));
            router.refresh();
          }}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this deliverable?"
        description={deleting ? `"${deleting.name}" will be removed from this project and from the client portal.` : undefined}
        onConfirm={async () => {
          if (!deleting) return;
          const res = await deleteDeliverable(deleting.id);
          if (!res.ok) toast.error(res.error);
          else {
            toast.success("Deliverable deleted");
            router.refresh();
          }
        }}
      />
    </>
  );
}
