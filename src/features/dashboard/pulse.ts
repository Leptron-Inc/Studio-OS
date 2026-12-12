/** Pure helpers behind the Studio Pulse panel. No imports, so `node --test` runs this file as it is. */

export const DAY_FROM_HOUR = 6;
export const DAY_TO_HOUR = 24;

export type PulseEvent = { name: string; project: string; date: string; start_time: string | null; venue: string | null };

/** Minutes since midnight in Asia/Kolkata (the studio's clock, whatever the server's). */
export function istMinutes(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return get("hour") * 60 + get("minute");
}

const minutesOf = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** "16:30:00" -> "4:30 PM". */
export function clock(time: string): string {
  const h = Number(time.slice(0, 2));
  const m = time.slice(3, 5);
  return `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? "AM" : "PM"}`;
}

/** Position on the day strip (06:00 to 24:00) as a 0 to 100 percentage; clamped, so an early shoot sits at the left edge. */
export function dayPercent(minutes: number): number {
  const from = DAY_FROM_HOUR * 60;
  const to = DAY_TO_HOUR * 60;
  return Math.max(0, Math.min(100, ((minutes - from) / (to - from)) * 100));
}

/**
 * The next event: the first one still ahead. Today's event counts until three hours after its start (a shoot in progress is still
 * "next"), or all day when it has no start time. Input is sorted by date then time, as the dashboard query returns it.
 */
export function nextEvent<T extends { date: string; start_time: string | null }>(events: readonly T[], today: string, nowMin: number): T | null {
  return (
    events.find((e) => e.date > today || (e.date === today && (e.start_time === null || minutesOf(e.start_time) + 180 >= nowMin))) ?? null
  );
}

export type DayMarker = { label: string; percent: number; timed: boolean };

/** Today's events as markers on the day strip. Events without a time are listed as untimed (the strip shows them as a chip). */
export function dayMarkers(events: readonly { name: string; date: string; start_time: string | null }[], today: string): DayMarker[] {
  return events
    .filter((e) => e.date === today)
    .map((e) => ({
      label: e.start_time ? `${e.name}, ${clock(e.start_time)}` : `${e.name}, all day`,
      percent: e.start_time ? dayPercent(minutesOf(e.start_time)) : 0,
      timed: e.start_time !== null,
    }));
}

export type DeliveryRow = { name: string; status: string; due_date: string | null; projects: { name: string } | { name: string }[] | null };

/** The not-done deliverable with the earliest due date from today on. Overdue ones are not "next": they are counted on the Post-production card. */
export function nextDelivery(rows: readonly DeliveryRow[], today: string): { name: string; project: string; due_date: string } | null {
  let best: DeliveryRow | null = null;
  for (const r of rows) {
    if (r.status === "done" || !r.due_date || r.due_date < today) continue;
    if (!best || r.due_date < best.due_date!) best = r;
  }
  if (!best || !best.due_date) return null;
  const p = Array.isArray(best.projects) ? best.projects[0] : best.projects;
  return { name: best.name, project: p?.name ?? "", due_date: best.due_date };
}

/** Distinct assigned crew across events (a person on two events counts once). */
export function distinctCrew(events: readonly { crew_member_ids: readonly string[] }[]): number {
  return new Set(events.flatMap((e) => e.crew_member_ids)).size;
}
