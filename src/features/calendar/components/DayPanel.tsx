import { shortDay } from "../range";
import type { CalendarEvent } from "../queries";
import { EventChip } from "./EventChip";

/** The tapped day's events (the phone's way into an event; also the "+n more" target on wide screens). */
export function DayPanel({ day, events, onOpen }: { day: string | null; events: CalendarEvent[]; onOpen: (id: string) => void }) {
  if (!day) return null;
  const list = events.filter((e) => e.date === day);
  return (
    <section className="mt-4 rounded-xl border p-3" aria-label={`Events on ${shortDay(day)}`} data-testid="day-panel">
      <h2 className="mb-2 text-sm font-medium">{shortDay(day)}</h2>
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">No events this day.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {list.map((e) => (
            <EventChip key={e.id} event={e} onOpen={onOpen} />
          ))}
        </div>
      )}
    </section>
  );
}
