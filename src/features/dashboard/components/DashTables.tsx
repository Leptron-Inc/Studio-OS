import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { DashboardData } from "../queries";

function TableCard({ title, count, empty, children }: { title: string; count: string; empty: string | null; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-medium text-muted-foreground">{title}</span>
          <span className="text-sm">{count}</span>
        </div>
        {empty ? <p className="subcard p-4 text-sm text-muted-foreground">{empty}</p> : <div className="subcard relative overflow-x-auto">{children}</div>}
      </CardContent>
    </Card>
  );
}

const th = "px-3 py-2.5 sm:px-4 text-left text-sm font-medium text-muted-foreground";
const td = "px-3 py-3 text-sm sm:px-4";

export function UpcomingEventsTable({ events }: { events: DashboardData["upcoming"] }) {
  return (
    <TableCard title="Upcoming events" count={events.length ? `Next ${events.length}` : "Nothing scheduled"} empty={events.length ? null : "No upcoming events. Add events to a project and they will appear here."}>
      <table className="w-full">
        <thead>
          <tr className="border-b">
            <th className={th}>Event</th>
            <th className={th}>Project</th>
            <th className={th}>Date</th>
            <th className={`${th} hidden sm:table-cell`}>Where</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {events.map((e) => (
            <tr key={e.id}>
              <td className={`${td} font-medium`}>{e.name}</td>
              <td className={td}>
                <Link href={`/app/projects/${e.project_id}`} className="hover:underline">
                  {e.project_name}
                </Link>
              </td>
              <td className={`${td} whitespace-nowrap`}>{formatDate(e.date)}</td>
              <td className={`${td} hidden max-w-48 truncate text-muted-foreground sm:table-cell`}>{[e.venue, e.city].filter(Boolean).join(", ") || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableCard>
  );
}

export function OverdueTable({ rows }: { rows: DashboardData["overdue"] }) {
  return (
    <TableCard title="Overdue payments" count={rows.length ? `${rows.length} ${rows.length === 1 ? "project" : "projects"}` : "All clear"} empty={rows.length ? null : "No overdue payments."}>
      <table className="w-full">
        <thead>
          <tr className="border-b">
            <th className={th}>Project</th>
            <th className={th}>Overdue</th>
            <th className={th}>Next due</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.project_id}>
              <td className={`${td} font-medium`}>
                <Link href={`/app/projects/${r.project_id}/payments`} className="hover:underline">
                  {r.name}
                </Link>
              </td>
              <td className={td}>
                <span className="rounded-pill bg-status-red px-1.5 py-0.5 font-medium text-status-red-fg tabular-nums">{formatMoney(r.overdue)}</span>
              </td>
              <td className={`${td} whitespace-nowrap`}>{formatDate(r.next_due_date)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableCard>
  );
}
