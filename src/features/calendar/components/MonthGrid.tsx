import { cn } from "@/lib/utils";
import { DOT_CLASS, groupByDate } from "../chips";
import type { CalendarEvent } from "../queries";
import { dayNumber, inMonth, WEEKDAYS } from "../range";
import { EventChip } from "./EventChip";

const MAX_CHIPS = 3;
const MAX_DOTS = 4;

/**
 * Month grid. Phones (<768px): each day is a tap target showing coloured dots (one per event);
 * the day's events open in the panel below. Wide screens: event chips inside the cells.
 * Nothing in here is wider than its column, so there is no sideways scroll at 375px.
 */
export function MonthGrid({
  weeks,
  anchor,
  today,
  events,
  selected,
  onSelect,
  onOpen,
}: {
  weeks: string[][];
  anchor: string;
  today: string;
  events: CalendarEvent[];
  selected: string | null;
  onSelect: (day: string) => void;
  onOpen: (id: string) => void;
}) {
  const byDay = groupByDate(events);
  return (
    <div className="overflow-hidden rounded-xl border" role="grid" aria-label="Month">
      <div className="grid grid-cols-7 border-b bg-muted/40 text-center text-xs font-medium text-muted-foreground" role="row">
        {WEEKDAYS.map((d) => (
          <div key={d} className="min-w-0 py-2" role="columnheader">
            <span className="md:hidden">{d[0]}</span>
            <span className="hidden md:inline">{d}</span>
          </div>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={week[0]} className="grid grid-cols-7 border-b last:border-b-0" role="row">
          {week.map((day) => {
            const list = byDay.get(day) ?? [];
            const isToday = day === today;
            const dim = !inMonth(day, anchor);
            return (
              <div
                key={day}
                role="gridcell"
                data-day={day}
                className={cn(
                  "relative flex min-h-14 min-w-0 flex-col gap-1 border-r p-1 last:border-r-0 md:min-h-28 md:p-1.5",
                  dim && "bg-muted/30 text-muted-foreground",
                  selected === day && "bg-primary/5 ring-1 ring-primary ring-inset",
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelect(day)}
                  aria-label={`${list.length} event${list.length === 1 ? "" : "s"} on ${day}`}
                  className="absolute inset-0 md:hidden"
                />
                <span
                  className={cn(
                    "pointer-events-none flex size-6 items-center justify-center self-start rounded-full text-xs font-medium md:pointer-events-auto",
                    isToday && "bg-primary text-primary-foreground",
                  )}
                  aria-current={isToday ? "date" : undefined}
                >
                  {dayNumber(day)}
                </span>

                {/* phones: dots */}
                <div className="pointer-events-none flex flex-wrap gap-0.5 md:hidden" aria-hidden>
                  {list.slice(0, MAX_DOTS).map((e) => (
                    <span key={e.id} className={cn("size-2 rounded-full", DOT_CLASS[e.state])} />
                  ))}
                  {list.length > MAX_DOTS && <span className="text-[10px] leading-2 text-muted-foreground">+{list.length - MAX_DOTS}</span>}
                </div>

                {/* wide screens: chips */}
                <div className="hidden min-w-0 flex-col gap-1 md:flex">
                  {list.slice(0, MAX_CHIPS).map((e) => (
                    <EventChip key={e.id} event={e} compact onOpen={onOpen} />
                  ))}
                  {list.length > MAX_CHIPS && (
                    <button type="button" onClick={() => onSelect(day)} className="px-1 text-left text-xs text-muted-foreground hover:underline">
                      +{list.length - MAX_CHIPS} more
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
