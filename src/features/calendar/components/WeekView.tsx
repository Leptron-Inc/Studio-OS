import { cn } from "@/lib/utils";
import { groupByDate } from "../chips";
import type { CalendarEvent } from "../queries";
import { dayNumber, shortDay } from "../range";
import { EventChip } from "./EventChip";

/**
 * Week: seven columns at 1280px+, otherwise one row per day (date on the left from 768px) inside a single white card.
 * Rows keep their natural height; an empty day is one short line. No orphan cards at any width.
 */
export function WeekView({ days, today, events, onOpen }: { days: string[]; today: string; events: CalendarEvent[]; onOpen: (id: string) => void }) {
  const byDay = groupByDate(events);
  return (
    <div className="table-card flex flex-col xl:grid xl:grid-cols-7" aria-label="Week">
      {days.map((day) => {
        const list = byDay.get(day) ?? [];
        const isToday = day === today;
        return (
          <section
            key={day}
            data-day={day}
            className="flex min-w-0 flex-col gap-2 border-b p-3 last:border-b-0 md:flex-row md:gap-4 xl:flex-col xl:gap-2 xl:border-r xl:border-b-0 xl:p-2 xl:last:border-r-0"
          >
            <h3 className="flex shrink-0 items-center gap-2 text-sm font-medium md:w-36 xl:w-auto">
              <span className="xl:hidden">{shortDay(day)}</span>
              <span className="hidden items-center gap-1.5 xl:inline-flex">
                {shortDay(day).split(",")[0]}
                <span className={cn("flex size-6 items-center justify-center rounded-full text-xs", isToday ? "bg-gold-tint font-semibold ring-1 ring-gold" : "text-muted-foreground")}>
                  {dayNumber(day)}
                </span>
              </span>
              {isToday && <span className="rounded-full bg-gold-tint px-2 py-0.5 text-xs font-medium ring-1 ring-gold xl:hidden">Today</span>}
            </h3>
            {list.length === 0 ? (
              <p className="text-xs text-muted-foreground md:py-1 xl:py-0">No events</p>
            ) : (
              <div className="grid min-w-0 flex-1 items-start gap-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-1">
                {list.map((e) => (
                  <EventChip key={e.id} event={e} onOpen={onOpen} />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
