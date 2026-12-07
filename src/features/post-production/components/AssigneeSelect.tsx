"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { OptionSelect } from "@/components/app/OptionSelect";
import { updateDeliverable } from "../actions";
import { UNASSIGNED } from "../constants";

export type Member = { id: string; name: string; active: boolean };

/** Assignee dropdown (owner/manager). An inactive person stays visible on rows they already hold. */
export function AssigneeSelect({ id, assignedTo, members, className }: { id: string; assignedTo: string | null; members: Member[]; className?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(assignedTo ?? UNASSIGNED);
  const [seen, setSeen] = useState(assignedTo);
  const [pending, start] = useTransition();
  if (assignedTo !== seen) {
    setSeen(assignedTo);
    setValue(assignedTo ?? UNASSIGNED);
  }
  const options = [
    { value: UNASSIGNED, label: "Unassigned" },
    ...members.filter((m) => m.active || m.id === assignedTo).map((m) => ({ value: m.id, label: m.active ? m.name : `${m.name} (inactive)` })),
  ];
  return (
    <OptionSelect
      value={value}
      options={options}
      disabled={pending}
      className={className}
      alignItemWithTrigger={false}
      onChange={(next) => {
        const prev = value;
        setValue(next);
        start(async () => {
          const res = await updateDeliverable(id, { assigned_to: next === UNASSIGNED ? null : next });
          if (!res.ok) {
            toast.error(res.error);
            setValue(prev);
            return;
          }
          router.refresh();
        });
      }}
    />
  );
}
