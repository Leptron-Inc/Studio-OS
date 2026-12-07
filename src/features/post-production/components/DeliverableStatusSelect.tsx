"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { OptionSelect } from "@/components/app/OptionSelect";
import { setDeliverableStatus } from "../actions";
import { DELIVERABLE_STATUSES, DELIVERABLE_STATUS_LABELS, type DeliverableStatus } from "../constants";

const OPTIONS = DELIVERABLE_STATUSES.map((s) => ({ value: s, label: DELIVERABLE_STATUS_LABELS[s] }));

/** Inline status dropdown. Works for every role: the database lets crew change only their own deliverables. */
export function DeliverableStatusSelect({ id, status, className }: { id: string; status: DeliverableStatus; className?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [seen, setSeen] = useState(status);
  const [pending, start] = useTransition();
  if (status !== seen) {
    setSeen(status);
    setValue(status);
  }
  return (
    <OptionSelect
      value={value}
      options={OPTIONS}
      disabled={pending}
      className={className}
      alignItemWithTrigger={false}
      onChange={(next) => {
        const prev = value;
        setValue(next as DeliverableStatus);
        start(async () => {
          const res = await setDeliverableStatus(id, next);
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
