import { formatDate } from "@/lib/dates";
import { footageProgress } from "../progress";
import type { FootageEvent } from "../queries";
import { FootageProgress } from "./FootageProgress";
import { FootageSlotRow } from "./FootageSlotRow";

/** One event: its date, a capsule progress bar and a row per crew slot. */
export function FootageEventCard({ event, showName = true }: { event: FootageEvent; showName?: boolean }) {
  const progress = footageProgress(event.slots);
  return (
    <section className="rounded-card bg-card p-4" aria-label={event.name}>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-medium">{event.name}</h3>
          <p className="text-sm text-muted-foreground">{formatDate(event.date)}</p>
        </div>
        {event.slots.length > 0 && (
          <div className="sm:w-72">
            <FootageProgress progress={progress} />
          </div>
        )}
      </div>
      {event.slots.length === 0 ? (
        <p className="subcard p-3 text-sm text-muted-foreground">No crew slots on this event yet. Add them on the Crew tab.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {event.slots.map((s) => (
            <FootageSlotRow key={s.id} slot={s} showName={showName} />
          ))}
        </ul>
      )}
    </section>
  );
}
