import { TriangleAlert } from "lucide-react";
import { clashMessage, type Conflict } from "../../crew/clash";

/** Inline red warning: this person is already booked that day. A warning, never a block. */
export function ClashWarning({ name, conflicts }: { name: string; conflicts: Conflict[] }) {
  return (
    <div role="alert" className="flex items-start gap-2 rounded-lg bg-status-red p-2.5 text-sm text-status-red-fg">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" />
      <p>{clashMessage(name, conflicts)}</p>
    </div>
  );
}
