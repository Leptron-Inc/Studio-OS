import Link from "next/link";
import { formatDate } from "@/lib/dates";
import type { DashboardData } from "../queries";
import { DashCard, EmptyLine } from "./DashCard";

type Data = Extract<DashboardData, { kind: "data" }>;

/** Events in the next 7 days: crew assigned x/y, and a red dot for an open slot or a clash. */
export function WeekEventsCard({ events }: { events: Data["week"] }) {
  return (
    <DashCard title="This week's events" href="/app/calendar">
      {events.length === 0 ? (
        <EmptyLine>Nothing in the next 7 days.</EmptyLine>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {events.map((e) => (
            <li key={e.id}>
              <Link href={`/app/projects/${e.project_id}`} className="subcard flex items-center justify-between gap-2 p-2.5 transition-colors hover:bg-white/60">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{e.name} · {e.project_name}</span>
                  <span className="block text-xs text-muted-foreground">{formatDate(e.date)}{e.start_time ? `, ${e.start_time.slice(0, 5)}` : ""}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5 text-sm tabular-nums">
                  {e.crew.flag && (
                    <span className="size-2 rounded-full bg-status-red-fg" role="img" aria-label={e.crew.flag === "clash" ? "Crew clash" : "Crew slot not assigned"} title={e.crew.flag === "clash" ? "A crew member is double-booked" : "A crew slot is not assigned"} />
                  )}
                  {e.crew.total === 0 ? <span className="text-muted-foreground">No crew</span> : <span>{e.crew.filled}/{e.crew.total} crew</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashCard>
  );
}
