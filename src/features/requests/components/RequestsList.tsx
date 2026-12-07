import { cn } from "@/lib/utils";
import type { RequestRow as Row } from "../queries";
import { REQUEST_GRID, REQUEST_GRID_SOLO, RequestRow, type Person } from "./RequestRow";

const HEAD = "text-sm font-medium text-muted-foreground";

/** White rows inside a grey card. Header row from 1024px; each row is a card on phones. */
export function RequestsList({ rows, people, canManage, showProject, tab }: { rows: Row[]; people: Person[]; canManage: boolean; showProject: boolean; tab: "pending" | "done" }) {
  return (
    <div className="rounded-card bg-card p-1">
      <div className="subcard overflow-hidden">
        <div className={cn("hidden border-b px-3 py-2.5", showProject ? REQUEST_GRID : REQUEST_GRID_SOLO)}>
          {showProject && <span className={HEAD}>Project</span>}
          <span className={HEAD}>Category</span>
          <span className={HEAD}>Request</span>
          <span className={HEAD}>Source</span>
          <span className={HEAD}>Assigned to</span>
          <span className={HEAD}>{tab === "done" ? "Done" : "Created"}</span>
          <span />
        </div>
        <ul className="divide-y">
          {rows.map((r) => (
            <RequestRow key={r.id} row={r} people={people} canManage={canManage} showProject={showProject} />
          ))}
        </ul>
      </div>
    </div>
  );
}
