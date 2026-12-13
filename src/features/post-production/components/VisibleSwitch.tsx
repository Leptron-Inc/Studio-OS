"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { updateDeliverable } from "../actions";

/** "Visible to client" toggle. Stored now; the client portal reads it from Day 11. */
export function VisibleSwitch({ id, visible, name }: { id: string; visible: boolean; name?: string }) {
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
      aria-label={name ? `Visible to client: ${name}` : "Visible to client"}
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
      // The button is the 44px tap target (below 1280px, and on touch at any width); the track inside is the visible switch.
      className="group inline-flex min-h-11 min-w-11 shrink-0 items-center justify-start rounded-full focus-visible:outline-none disabled:opacity-60 xl:pointer-fine:min-h-6 xl:pointer-fine:min-w-0"
    >
      <span className={cn("relative inline-flex h-6 w-10 items-center rounded-full transition-colors group-focus-visible:ring-3 group-focus-visible:ring-ring/30", on ? "bg-[var(--dot-green)]" : "bg-border")}>
        <span className={cn("inline-block size-5 rounded-full bg-white shadow-button transition-transform", on ? "translate-x-4" : "translate-x-0.5")} />
      </span>
    </button>
  );
}
