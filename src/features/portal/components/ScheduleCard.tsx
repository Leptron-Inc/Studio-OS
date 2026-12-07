import { Clock, MapPin } from "lucide-react";
import { eventDate, timeRange } from "@/features/public-quote/format";
import type { Portal } from "../schemas";

/** Google Maps search for the venue text. The link opens in a new tab with no referrer. */
export function mapsUrl(venue: string, city: string | null): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([venue, city].filter(Boolean).join(", "))}`;
}

/** The events: date, time and venue. Who is covering them stays with the studio. */
export function ScheduleCard({ events }: { events: Portal["events"] }) {
  if (events.length === 0) return null;
  return (
    <section className="flex flex-col gap-3 rounded-card bg-card p-4" aria-labelledby="schedule-h">
      <h2 id="schedule-h" className="font-serif text-xl font-semibold">Your schedule</h2>
      <ol className="flex flex-col gap-2">
        {events.map((e, i) => {
          const time = timeRange(e.start_time, e.end_time);
          return (
            <li key={i} className="subcard flex flex-col gap-1 p-4" data-testid="portal-event">
              <p className="text-xs font-medium tracking-wide text-primary uppercase">{eventDate(e.date) ?? "Date to be confirmed"}</p>
              <h3 className="text-base font-semibold">{e.name}</h3>
              {time && (
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><Clock className="size-3.5 shrink-0" /> {time}</p>
              )}
              {e.venue && (
                <a href={mapsUrl(e.venue, e.city)} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-start gap-1.5 text-sm text-primary underline-offset-4 hover:underline">
                  <MapPin className="mt-0.5 size-3.5 shrink-0" /> {[e.venue, e.city].filter(Boolean).join(", ")}
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
