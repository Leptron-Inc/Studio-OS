import { Users } from "lucide-react";
import { formatTime } from "@/features/public-quote/format";
import { cn } from "@/lib/utils";
import { CHIP_CLASS, CHIP_LABEL } from "../chips";
import type { CalendarEvent } from "../queries";

/**
 * One event on the calendar: project, event, crew assigned x/y. Colour = crew state (never money).
 * `compact` is the single-line version inside a month cell on wide screens.
 */
export function EventChip({ event, compact, onOpen }: { event: CalendarEvent; compact?: boolean; onOpen: (id: string) => void }) {
  const time = formatTime(event.start_time);
  const crew = event.total === 0 ? "No crew" : `${event.assigned}/${event.total}`;
  return (
    <button
      type="button"
      onClick={() => onOpen(event.id)}
      aria-label={`${event.name}, ${event.project.name}, crew ${event.assigned} of ${event.total}. ${CHIP_LABEL[event.state]}. Open`}
      data-state={event.state}
      data-testid="event-chip"
      className={cn(
        "relative z-10 flex w-full min-w-0 items-start gap-1.5 rounded-lg border text-left transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        CHIP_CLASS[event.state],
        compact ? "px-1.5 py-1 text-xs" : "min-h-11 px-2.5 py-2 text-sm",
      )}
    >
      <span className="min-w-0 flex-1">
        {/* Names wrap on spaces and hyphens only, never inside a word (no break-all / break-words). */}
        <span className="line-clamp-2 block font-medium leading-tight [overflow-wrap:normal] [word-break:normal]">{event.name}</span>
        <span className="mt-0.5 flex items-center justify-between gap-1.5 text-xs opacity-80">
          <span className="truncate">{time}</span>
          <span className="flex shrink-0 items-center gap-1 tabular-nums">
            {!compact && <Users className="size-3" aria-hidden />}
            {crew}
          </span>
        </span>
        {compact ? <span className="sr-only">{event.project.name}</span> : <span className="block truncate text-xs opacity-80">{event.project.name}</span>}
      </span>
    </button>
  );
}
