"use client";

import { CalendarSearch } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/app/EmptyState";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import type { CalendarData } from "../queries";
import { monthGrid, weekRange } from "../range";
import { calendarHref, type CalendarParams } from "../schemas";
import { CalendarToolbar } from "./CalendarToolbar";
import { DayPanel } from "./DayPanel";
import { EventDrawer } from "./EventDrawer";
import { ExportLink } from "./ExportLink";
import { MemberFilter } from "./MemberFilter";
import { MonthGrid } from "./MonthGrid";
import { WeekView } from "./WeekView";

/** Manager calendar: toolbar, month grid or week list, the tapped day's events, and the empty-month shortcut. */
export function CalendarView({ data, params }: { data: CalendarData; params: CalendarParams }) {
  const { today, events, nextDate, members } = data;
  const [picked, setPicked] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const days = params.view === "week" ? weekRange(params.date).days : null;
  const grid = params.view === "month" ? monthGrid(params.date) : null;
  // default tapped day: today if it's on this page, else the first day that has an event
  const inRange = (d: string) => d >= data.range.from && d <= data.range.to;
  const selected = picked && inRange(picked) ? picked : inRange(today) ? today : (events[0]?.date ?? null);

  const open = (eventId: string) => setOpenId(eventId);
  const openEvent = events.find((e) => e.id === openId) ?? null; // re-read from fresh data after every save

  return (
    <div>
      <CalendarToolbar params={params} today={today} extra={
          <>
            <MemberFilter members={members} params={params} today={today} />
            <ExportLink params={params} />
          </>
        } />

      {events.length === 0 && (
        <div className="mb-4">
          <EmptyState
            icon={CalendarSearch}
            title={params.view === "week" ? "No events this week" : "No events this month"}
            description={nextDate ? `Your next event is on ${formatDate(nextDate)}.` : "No upcoming events. Add events on a project's Events tab."}
          >
            {nextDate && (
              <Button nativeButton={false} render={<Link href={calendarHref({ ...params, date: nextDate }, today)} />}>
                Jump to {formatDate(nextDate)}
              </Button>
            )}
          </EmptyState>
        </div>
      )}

      {grid ? (
        <>
          <MonthGrid weeks={grid.weeks} anchor={params.date} today={today} events={events} selected={selected} onSelect={setPicked} onOpen={open} />
          <DayPanel day={selected} events={events} onOpen={open} />
        </>
      ) : (
        days && <WeekView days={days} today={today} events={events} onOpen={open} />
      )}

      <EventDrawer event={openEvent} members={members} onClose={() => setOpenId(null)} />
    </div>
  );
}
