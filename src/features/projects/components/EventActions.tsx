"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { deleteEvent } from "../actions";
import type { EventInput } from "../schemas";
import { EventSheet } from "./EventSheet";

/** Edit / delete for one event (owner/manager). Delete warns about the crew slots that go with it. */
export function EventActions({
  projectId,
  eventId,
  values,
  slotCount,
  assignedCount,
}: {
  projectId: string;
  eventId: string;
  values: EventInput;
  slotCount: number;
  assignedCount: number;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const remove = () =>
    startTransition(async () => {
      const res = await deleteEvent(projectId, eventId);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Event deleted");
      router.refresh();
    });

  const slotsNote =
    slotCount === 0
      ? "It has no crew slots."
      : `Its ${slotCount} crew slot${slotCount === 1 ? "" : "s"}${assignedCount ? ` (${assignedCount} assigned)` : ""} will be removed too.`;

  return (
    <div className="flex shrink-0 gap-1">
      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Edit ${values.name}`} onClick={() => setEditOpen(true)}>
        <Pencil />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`Delete ${values.name}`}
        className="text-muted-foreground hover:text-destructive"
        disabled={pending}
        onClick={() => setConfirmOpen(true)}
      >
        <Trash2 />
      </Button>
      <EventSheet open={editOpen} onOpenChange={setEditOpen} projectId={projectId} eventId={eventId} defaults={values} />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Delete ${values.name}?`}
        description={`${slotsNote} Payment due dates don't change.`}
        confirmLabel="Delete event"
        onConfirm={remove}
      />
    </div>
  );
}
