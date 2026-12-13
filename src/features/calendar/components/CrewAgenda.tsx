import { CalendarX, Clock, MapPin, UserRound } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { eventDate, timeRange } from "@/features/public-quote/format";
import type { AgendaItem } from "../crewAgenda";

/** A crew member's schedule: a plain list by date. Read-only, phone first, no money. */
export function CrewAgenda({ result }: { result: { linked: false } | { linked: true; name: string; items: AgendaItem[] } }) {
  if (!result.linked) {
    return (
      <EmptyState
        icon={UserRound}
        title="You're not linked to a team member yet"
        description="Ask your studio owner to link your login to your name in Team. Your schedule will show up here."
      />
    );
  }
  if (result.items.length === 0) {
    return <EmptyState icon={CalendarX} title="Nothing coming up" description="Events you're assigned to will appear here." />;
  }
  return (
    <ul className="grid items-start gap-3 md:grid-cols-2" aria-label="Your schedule">
      {result.items.map((i, n) => {
        const when = timeRange(i.start_time, i.end_time);
        return (
          <li key={`${i.date}|${i.event}|${i.slot_label}|${n}`} className="table-card p-4" data-testid="agenda-item">
            <p className="text-xs font-semibold tracking-wide text-gold-deep uppercase">{eventDate(i.date)}</p>
            <h3 className="mt-0.5 text-base font-medium break-words">{i.event}</h3>
            <p className="text-sm text-muted-foreground">{i.project}</p>
            <div className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground">
              {when && (
                <span className="flex items-center gap-1.5">
                  <Clock className="size-4" /> {when}
                </span>
              )}
              {i.venue && (
                <span className="flex min-w-0 items-center gap-1.5">
                  <MapPin className="size-4 shrink-0" /> <span className="truncate">{i.venue}</span>
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <UserRound className="size-4" /> {i.slot_label}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
