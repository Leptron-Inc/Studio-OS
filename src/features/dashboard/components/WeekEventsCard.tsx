import Link from "next/link";
import { Avatar } from "@/components/app/Avatar";
import { formatDate } from "@/lib/dates";
import { clock } from "../pulse";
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
        <ul className="flex flex-col gap-2">
          {events.map((e, i) => (
            <li key={e.id} className="fade-up" style={{ ["--i" as string]: i }}>
              <Link href={`/app/projects/${e.project_id}`} className="subcard lift flex items-center gap-3 p-3 transition-colors hover:bg-muted">
                <Avatar name={e.project_name} className="size-9 text-sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{e.name} · {e.project_name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {formatDate(e.date)}{e.start_time ? `, ${clock(e.start_time)}` : ""}{e.venue ? ` · ${e.venue}` : ""}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <CrewDots filled={e.crew.filled} total={e.crew.total} flag={e.crew.flag} />
                  <span className="text-xs text-muted-foreground tabular-nums">{e.crew.total === 0 ? "No crew" : `${e.crew.filled}/${e.crew.total} crew`}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashCard>
  );
}

/** One dot per crew slot: filled = ink, open = hollow, red when the event has a clash. Text beside it says the same in words. */
function CrewDots({ filled, total, flag }: { filled: number; total: number; flag: "clash" | "open" | null }) {
  if (total === 0) return null;
  return (
    <span
      className="flex items-center gap-1"
      {...(flag ? { role: "img", "aria-label": flag === "clash" ? "Crew clash" : "Crew slot not assigned", title: flag === "clash" ? "A crew member is double-booked" : "A crew slot is not assigned" } : { "aria-hidden": true })}
    >
      {Array.from({ length: Math.min(total, 8) }, (_, i) => (
        <span key={i} className={`size-2.5 rounded-full ${i < filled ? (flag === "clash" ? "bg-status-red-fg" : "bg-primary") : "border-[1.5px] border-muted-foreground/60"}`} />
      ))}
    </span>
  );
}
