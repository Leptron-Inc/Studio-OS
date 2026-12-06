import { cn } from "@/lib/utils";
import { groupByDate } from "../chips";
import type { CalendarEvent } from "../queries";
import { dayNumber, shortDay } from "../range";
import { EventChip } from "./EventChip";

/** Week: one column per day on wide screens, a stacked list on phones. */
export function WeekView({ days, today, events, onOpen }: { days: string[]; today: string; events: CalendarEvent[]; onOpen: (id: string) => void }) {
  const byDay = groupByDate(events);
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 xl:gap-2" aria-label="Week">
      {days.map((day) => {
        const list = byDay.get(day) ?? [];
        return (
          <section key={day} data-day={day} className={cn("flex min-w-0 flex-col gap-2 rounded-xl border p-3 xl:p-2", day === today && "border-primary/50 bg-primary/5")}>
            <h3 className="flex items-center gap-2 text-sm font-medium">
              <span className="xl:hidden">{shortDay(day)}</span>
              <span className="hidden xl:inline">
                {shortDay(day).split(",")[0]} <span className="text-muted-foreground">{dayNumber(day)}</span>
              </span>
              {day === today && <span className="rounded-full bg-primary px-2 text-xs text-primary-foreground">Today</span>}
            </h3>
            {list.length === 0 ? (
              <p className="text-xs text-muted-foreground">No events</p>
            ) : (
              list.map((e) => <EventChip key={e.id} event={e} onOpen={onOpen} />)
            )}
          </section>
        );
      })}
    </div>
  );
}
