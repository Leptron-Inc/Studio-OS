"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { updateDeliverable } from "../actions";

/** "Visible to client" toggle. Stored now; the client portal reads it from Day 11. */
export function VisibleSwitch({ id, visible }: { id: string; visible: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(visible);
  const [seen, setSeen] = useState(visible);
  const [pending, start] = useTransition();
  if (visible !== seen) {
    setSeen(visible);
    setOn(visible);
  }
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="Visible to client"
      disabled={pending}
      onClick={() => {
        const next = !on;
        setOn(next);
        start(async () => {
          const res = await updateDeliverable(id, { visible_to_client: next });
          if (!res.ok) {
            toast.error(res.error);
            setOn(!next);
            return;
          }
          router.refresh();
        });
      }}
      className={cn(
        "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none disabled:opacity-60 pointer-coarse:h-7 pointer-coarse:w-12",
        on ? "bg-primary" : "bg-border",
      )}
    >
      <span className={cn("inline-block size-5 rounded-full bg-white shadow-button transition-transform pointer-coarse:size-6", on ? "translate-x-4 pointer-coarse:translate-x-5" : "translate-x-0.5")} />
    </button>
  );
}
