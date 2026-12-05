import { Users } from "lucide-react";
import { StatusBadge } from "@/components/app/StatusBadge";
import { cn } from "@/lib/utils";

/** "Crew 3/5": green when complete, amber when slots are open, grey when there are no slots yet. */
export function CrewBadge({ assigned, total }: { assigned: number; total: number }) {
  const tone =
    total === 0 ? "bg-status-grey text-status-grey-fg" : assigned >= total ? "bg-status-green text-status-green-fg" : "bg-status-amber text-status-amber-fg";
  return (
    <span
      className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums", tone)}
      title={total === 0 ? "No crew slots yet" : `${assigned} of ${total} crew slots assigned`}
    >
      <Users className="size-3" />
      {total === 0 ? "No crew" : `${assigned}/${total}`}
    </span>
  );
}

/** Paid / Due / Overdue, or a quiet "No schedule". */
export function PaymentBadge({ state }: { state: "paid" | "due" | "overdue" | null | undefined }) {
  if (state === undefined) return null;
  if (state === null) return <StatusBadge status="no_schedule" />;
  return <StatusBadge status={state} />;
}
