import type { DashboardData } from "../queries";
import { OverdueTable, UpcomingEventsTable } from "./DashTables";

export function DashTablesRow({ upcoming, overdue }: { upcoming: DashboardData["upcoming"]; overdue: DashboardData["overdue"] }) {
  return (
    <div className="flex flex-col gap-3">
      <UpcomingEventsTable events={upcoming} />
      <OverdueTable rows={overdue} />
    </div>
  );
}
