"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/app/StatusBadge";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/dates";
import { updateDeliverable } from "../actions";
import { isOverdue } from "../overdue";

/** Due date. Red "Overdue" pill when it is before today (IST) and the deliverable isn't done; due today is fine. */
export function DueDateCell({ id, status, dueDate, today, editable }: { id: string; status: string; dueDate: string | null; today: string; editable: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(dueDate ?? "");
  const [seen, setSeen] = useState(dueDate);
  const [pending, start] = useTransition();
  if (dueDate !== seen) {
    setSeen(dueDate);
    setValue(dueDate ?? "");
  }
  const overdue = isOverdue({ status, due_date: value || null }, today);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {editable ? (
        <Input
          type="date"
          value={value}
          disabled={pending}
          aria-label="Due date"
          className="w-40 min-w-0"
          onChange={(e) => {
            const next = e.target.value;
            const prev = value;
            setValue(next);
            start(async () => {
              const res = await updateDeliverable(id, { due_date: next === "" ? null : next });
              if (!res.ok) {
                toast.error(res.error);
                setValue(prev);
                return;
              }
              router.refresh();
            });
          }}
        />
      ) : (
        <span className="text-sm tabular-nums">{value ? formatDate(value) : "No date"}</span>
      )}
      {overdue && <StatusBadge status="overdue" />}
    </div>
  );
}
