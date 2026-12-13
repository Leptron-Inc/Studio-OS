import { CalendarDays } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { StatusBadge } from "@/components/app/StatusBadge";
import { formatDate, todayIST } from "@/lib/dates";
import type { CrewDashboardData } from "../crewQueries";
import { DashCard, EmptyLine } from "./DashCard";
import { istMinutes, nextDelivery } from "../pulse";
import { StudioPulse } from "./StudioPulse";
import { LinkButton } from "@/components/app/LinkButton";

/** Crew version: my next events and my deliverables. Nothing about money. */
export function CrewDashboard({ data }: { data: CrewDashboardData }) {
  if (!data.linked) {
    return (
      <EmptyState icon={CalendarDays} title="Your schedule isn't set up yet" description="Ask the studio to link your login to your name in Team. Then your events and work show up here.">
        <LinkButton href="/app/calendar">Open calendar</LinkButton>
      </EmptyState>
    );
  }
  const today = todayIST();
  return (
    <div className="grid items-start gap-3 md:grid-cols-[minmax(0,1fr)_21rem]">
      {/* Only this person's own events and deliverables: no money, rates or phone numbers, ever. */}
      <div className="mx-auto w-full max-w-[26rem] md:col-start-2 md:row-span-2 md:row-start-1 md:max-w-none">
        <StudioPulse
          p={{
            variant: "crew",
            today,
            nowMinutes: istMinutes(),
            events: data.events.map((e) => ({ name: e.event, project: e.project, date: e.date, start_time: e.start_time, venue: e.venue })),
            openDeliverables: data.deliverables.length,
            nextDelivery: nextDelivery(data.deliverables.map((d) => ({ name: d.name, status: d.status, due_date: d.due_date, projects: { name: d.project } })), today),
          }}
        />
      </div>
      <DashCard title="My next events" href="/app/calendar">
        {data.events.length === 0 ? (
          <EmptyLine>No events assigned to you yet.</EmptyLine>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {data.events.map((e, i) => (
              <li key={`${e.date}-${i}`} className="subcard flex flex-col gap-0.5 p-3">
                <span className="text-sm font-medium">{e.event} · {e.project}</span>
                <span className="text-xs text-muted-foreground">
                  {formatDate(e.date)}{e.start_time ? `, ${e.start_time.slice(0, 5)}` : ""} · {e.slot_label}{e.venue ? ` · ${e.venue}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </DashCard>
      <DashCard title="My deliverables" href="/app/post-production">
        {data.deliverables.length === 0 ? (
          <EmptyLine>Nothing assigned to you.</EmptyLine>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {data.deliverables.map((d) => (
              <li key={d.id} className="subcard flex items-center justify-between gap-2 p-3">
                <span className="min-w-0">
                  <span className="block text-sm font-medium break-words">{d.name}</span>
                  <span className="block text-xs text-muted-foreground break-words">{d.project}{d.due_date ? ` · due ${formatDate(d.due_date)}` : ""}</span>
                </span>
                <StatusBadge status={d.status} />
              </li>
            ))}
          </ul>
        )}
      </DashCard>
    </div>
  );
}
