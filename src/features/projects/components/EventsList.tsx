import { CalendarPlus, Clock, MapPin, UserRound } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { eventDate, timeRange } from "@/features/public-quote/format";
import { Avatar } from "@/components/app/Avatar";
import { cn } from "@/lib/utils";
import type { ProjectData } from "../queries";
import { sortEvents } from "../status";
import { AddEventButton } from "./AddEventButton";
import { CrewBadge } from "./ProjectBadges";
import { EventActions } from "./EventActions";

type Event = NonNullable<ProjectData["project"]["events"]>[number];

/** Events in running order with their crew slots (assigning crew comes on the Crew tab). */
export function EventsList({ projectId, events, canEdit }: { projectId: string; events: Event[]; canEdit: boolean }) {
  if (events.length === 0) {
    return (
      <EmptyState icon={CalendarPlus} title="No events yet" description="Add the Haldi, Sangeet, Wedding and the rest, with dates and venues.">
        {canEdit && <AddEventButton projectId={projectId} label="Add the first event" />}
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {canEdit && (
        <div className="flex justify-end">
          <AddEventButton projectId={projectId} />
        </div>
      )}
      <ol className="flex flex-col gap-3">
        {sortEvents(events).map((e) => {
          const slots = e.event_crew ?? [];
          const assigned = slots.filter((s) => s.team_member_id).length;
          const when = timeRange(e.start_time, e.end_time);
          const where = [e.venue, e.city].filter(Boolean).join(", ");
          return (
            <li key={e.id} className="rounded-card bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-wide text-primary uppercase">{eventDate(e.date) ?? "Date to be confirmed"}</p>
                  <h3 className="mt-0.5 text-base font-medium break-words">{e.name}</h3>
                </div>
                {canEdit && (
                  <EventActions
                    projectId={projectId}
                    eventId={e.id}
                    slotCount={slots.length}
                    assignedCount={assigned}
                    values={{
                      name: e.name,
                      date: e.date ?? "",
                      start_time: e.start_time?.slice(0, 5) ?? "",
                      end_time: e.end_time?.slice(0, 5) ?? "",
                      venue: e.venue ?? "",
                      city: e.city ?? "",
                      notes: e.notes ?? "",
                    }}
                  />
                )}
              </div>
              {(when || where) && (
                <div className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:gap-4">
                  {when && (
                    <span className="flex items-center gap-1.5">
                      <Clock className="size-4" /> {when}
                    </span>
                  )}
                  {where && (
                    <span className="flex min-w-0 items-center gap-1.5">
                      <MapPin className="size-4 shrink-0" /> <span className="break-words">{where}</span>
                    </span>
                  )}
                </div>
              )}
              {e.notes && <p className="mt-2 text-sm whitespace-pre-line">{e.notes}</p>}

              <div className="mt-3 border-t pt-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">Crew</span>
                  <CrewBadge assigned={assigned} total={slots.length} />
                </div>
                {slots.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No crew slots for this event.</p>
                ) : (
                  <ul className="grid gap-2 sm:grid-cols-2">
              {slots.map((s) => (
                <li key={s.id} className="subcard flex min-w-0 items-center gap-2.5 px-3 py-2 text-sm">
                  {s.member ? (
                    <Avatar name={s.member.name} className="size-7" />
                  ) : (
                    <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full border border-dashed text-muted-foreground">
                      <UserRound className="size-3.5" />
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className={cn("block font-medium break-words", !s.member && "text-status-amber-fg")}>{s.member?.name ?? "Unassigned"}</span>
                    <span className="block text-xs break-words text-muted-foreground">{s.slot_label}</span>
                  </span>
                </li>
              ))}
            </ul>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
