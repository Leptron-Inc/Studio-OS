import { Clock, MapPin, Users } from "lucide-react";
import { crewLabel, eventDate, timeRange } from "../format";
import type { PublicQuote } from "../schemas";

/** Date, name, time and venue for each event, with the crew covering it. */
export function EventsTimeline({ events }: { events: PublicQuote["events"] }) {
  if (events.length === 0) return null;

  return (
    <section className="flex flex-col gap-4 rounded-card border bg-card p-5 shadow-card" aria-labelledby="events-heading">
      <h2 id="events-heading" className="font-serif text-xl font-semibold">
        Your events
      </h2>
      <ol className="relative flex flex-col gap-6 border-l border-border pl-6">
        {events.map((e, i) => {
          const time = timeRange(e.start_time, e.end_time);
          const place = [e.venue, e.city].filter(Boolean).join(", ");
          return (
            <li key={i} className="relative">
              <span className="absolute top-1.5 -left-[1.95rem] size-3 rounded-full border-2 border-card bg-gold ring-1 ring-gold/30" aria-hidden />
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{eventDate(e.date) ?? "Date to be confirmed"}</p>
              <h3 className="mt-0.5 text-lg font-semibold">{e.name}</h3>
              <div className="mt-1 flex flex-col gap-1 text-sm text-muted-foreground">
                {time && (
                  <p className="flex items-center gap-1.5">
                    <Clock className="size-3.5 shrink-0" /> {time}
                  </p>
                )}
                {place && (
                  <p className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 size-3.5 shrink-0" /> {place}
                  </p>
                )}
              </div>
              {e.crew.length > 0 && (
                <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label={`Crew for ${e.name}`}>
                  {e.crew.map((c, j) => (
                    <li key={j} className="flex items-center gap-1 rounded-full bg-subcard px-2.5 py-1 text-xs">
                      <Users className="size-3 text-muted-foreground" /> {crewLabel(c.role, c.qty)}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
