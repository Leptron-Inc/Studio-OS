"use client";

import { Loader2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { bulkUpdateDeliverables } from "../actions";
import { DELIVERABLE_STATUSES, DELIVERABLE_STATUS_LABELS, UNASSIGNED, type DeliverableStatus } from "../constants";
import type { Member } from "./AssigneeSelect";

type Pending = { kind: "status"; value: DeliverableStatus } | { kind: "assignee"; value: string };

const STATUS_OPTIONS = DELIVERABLE_STATUSES.map((s) => ({ value: s, label: DELIVERABLE_STATUS_LABELS[s] }));

/** Change status or assignee on the selected rows. Always confirms, showing the count and the action. */
export function BulkBar({
  ids, members, onClear, onDone,
}: {
  ids: string[];
  members: Member[];
  onClear: () => void;
  /** Called with the ids that were updated, so only those leave the selection. */
  onDone: (updated: string[]) => void;
}) {
  const [status, setStatus] = useState<string | null>(null);
  const [assignee, setAssignee] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const n = ids.length;
  const noun = `${n} deliverable${n === 1 ? "" : "s"}`;
  const memberName = (id: string) => (id === UNASSIGNED ? "nobody (unassigned)" : members.find((m) => m.id === id)?.name ?? "that person");

  async function apply(p: Pending) {
    setBusy(true);
    const res = await bulkUpdateDeliverables({
      ids,
      change: p.kind === "status" ? { status: p.value } : { assigned_to: p.value === UNASSIGNED ? null : p.value },
    });
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    if (res.data.kind === "all") toast.success(res.data.message);
    else if (res.data.kind === "partial") toast.warning(res.data.message);
    else toast.error(res.data.message);
    onDone(res.data.ids);
    setStatus(null);
    setAssignee(null);
  }

  const description =
    pending?.kind === "status"
      ? `Change ${noun} to "${DELIVERABLE_STATUS_LABELS[pending.value]}"?`
      : pending
        ? `Assign ${noun} to ${memberName(pending.value)}?`
        : undefined;

  return (
    <div
      role="region"
      aria-label="Bulk actions"
      className="sticky bottom-3 z-20 mt-3 flex flex-wrap items-center gap-2 rounded-card border bg-white p-3 shadow-sidebar"
    >
      <span className="mr-auto text-sm font-medium tabular-nums">{n} selected</span>
      <div className="flex items-center gap-1.5">
        <OptionSelect value={status} onChange={setStatus} options={STATUS_OPTIONS} placeholder="Set status…" className="w-36" alignItemWithTrigger={false} />
        <Button type="button" size="sm" disabled={!status || busy} onClick={() => status && setPending({ kind: "status", value: status as DeliverableStatus })}>
          Apply
        </Button>
      </div>
      <div className="flex items-center gap-1.5">
        <OptionSelect
          value={assignee}
          onChange={setAssignee}
          options={[{ value: UNASSIGNED, label: "Unassigned" }, ...members.filter((m) => m.active).map((m) => ({ value: m.id, label: m.name }))]}
          placeholder="Assign to…"
          className="w-40"
          alignItemWithTrigger={false}
        />
        <Button type="button" size="sm" disabled={!assignee || busy} onClick={() => assignee && setPending({ kind: "assignee", value: assignee })}>
          Apply
        </Button>
      </div>
      {busy && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Working" />}
      <Button type="button" variant="ghost" size="sm" onClick={onClear} disabled={busy}>
        <X /> Clear
      </Button>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title="Apply to selected deliverables"
        description={description}
        confirmLabel="Apply"
        confirmVariant="default"
        onConfirm={() => {
          if (pending) void apply(pending);
        }}
      />
    </div>
  );
}
