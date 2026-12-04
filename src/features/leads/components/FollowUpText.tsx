import { formatDate, todayIST } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** Next follow-up: red when overdue, amber when today. Closed leads aren't flagged. */
export function FollowUpText({ date, closed, className }: { date: string | null; closed?: boolean; className?: string }) {
  if (!date) return <span className={cn("text-muted-foreground", className)}>—</span>;
  const today = todayIST();
  const overdue = !closed && date < today;
  const due = !closed && date === today;
  return (
    <span
      className={cn(
        overdue && "font-medium text-status-red-fg",
        due && "font-medium text-status-amber-fg",
        className,
      )}
    >
      {due ? "Today" : formatDate(date)}
      {overdue && <span className="sr-only"> (overdue)</span>}
    </span>
  );
}
