import { CalendarClock, MapPin, Package, Users, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { clock, dayMarkers, dayPercent, nextEvent, DAY_FROM_HOUR, DAY_TO_HOUR, type PulseEvent } from "../pulse";
import { Aperture } from "./Aperture";

export type PulseInput = {
  /** "studio" = owner and manager (money callouts). "crew" = only the signed-in person's own events, never money. */
  variant: "studio" | "crew";
  today: string;
  nowMinutes: number;
  /** Upcoming events, sorted by date then time. Studio: this week's. Crew: their own. */
  events: PulseEvent[];
  /** Studio: distinct crew assigned to today's events. */
  crewToday?: number;
  /** Studio only. Omit for crew: the callout is not rendered. */
  balanceDue?: number;
  /** Crew only: their own open deliverables. */
  openDeliverables?: number;
  nextDelivery: { name: string; project: string; due_date: string } | null;
};

function dayWord(date: string, today: string): string {
  if (date === today) return "Today";
  const t = new Date(`${today}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  return date === t.toISOString().slice(0, 10) ? "Tomorrow" : formatDate(date);
}

function Chip({ icon, label, value, sub }: { icon: ReactNode; label: string; value: string; sub?: string }) {
  // No truncation: long names and venues wrap, so nothing is cut off at any width.
  return (
    <div className="glass flex min-w-0 flex-col gap-0.5 rounded-2xl p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <span aria-hidden className="text-foreground [&_svg]:size-3.5">{icon}</span>
        {label}
      </p>
      <p className="text-sm leading-snug font-semibold break-words">{value}</p>
      {sub && <p className="text-xs leading-snug break-words text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** Studio Pulse: the day at a glance. Uses only what the dashboard already loaded. */
export function StudioPulse({ p }: { p: PulseInput }) {
  const next = nextEvent(p.events, p.today, p.nowMinutes);
  const todays = p.events.filter((e) => e.date === p.today);
  const markers = dayMarkers(p.events, p.today);
  const nowPct = dayPercent(p.nowMinutes);
  const asOf = clock(`${String(Math.floor(p.nowMinutes / 60)).padStart(2, "0")}:${String(p.nowMinutes % 60).padStart(2, "0")}`);
  const studio = p.variant === "studio";
  const venue = next?.venue ?? null;

  return (
    <section aria-labelledby="pulse-title" className="pulse-surface rounded-card border p-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="pulse-title" className="text-base font-bold tracking-tight">Studio Pulse</h2>
        <span className="inline-flex items-center gap-1.5 rounded-full border bg-white px-2.5 py-1 text-xs font-semibold text-status-green-fg">
          <span aria-hidden className="live-dot size-2 rounded-full bg-[var(--dot-green)]" />
          Live · as of {asOf}
        </span>
      </div>

      <div className="mt-3 flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2">
          <Chip
            icon={<CalendarClock />}
            label="Next event"
            value={next ? next.name : "Nothing this week"}
            sub={next ? `${dayWord(next.date, p.today)}${next.start_time ? ` · ${clock(next.start_time)}` : ""}` : "Enjoy the quiet"}
          />
          {studio ? (
            <Chip
              icon={<Users />}
              label="Crew on site"
              value={todays.length === 0 ? "No shoots today" : `${p.crewToday ?? 0} ${p.crewToday === 1 ? "person" : "people"}`}
              sub={todays.length === 0 ? "Crew free" : `${todays.length} ${todays.length === 1 ? "event" : "events"} today`}
            />
          ) : (
            <Chip
              icon={<Users />}
              label="Your day"
              value={todays.length === 0 ? "No shoots today" : `${todays.length} ${todays.length === 1 ? "event" : "events"}`}
              sub={todays.length === 0 ? "Day off" : todays[0].name}
            />
          )}
        </div>

        <div className="relative mx-auto h-60 w-full max-w-[22rem]">
          {/* faint warm glow behind the lens, and hairlines from each callout to the orbit ring */}
          <div aria-hidden className="absolute top-1/2 left-1/2 aspect-square h-[110%] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: "radial-gradient(circle, var(--gold-glow), transparent 66%)" }} />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full">
            {[["25", "0", "37", "33"], ["75", "0", "63", "33"], ["25", "100", "37", "67"], ["75", "100", "63", "67"]].map(([x1, y1, x2, y2]) => (
              <line key={`${x1}${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#B9B1A4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          <Aperture className="absolute top-1/2 left-1/2 aspect-square h-full -translate-x-1/2 -translate-y-1/2" />
        </div>

        <div className="grid grid-cols-2 gap-2">
          {studio ? (
            <Chip icon={<Wallet />} label="Balance due" value={formatMoney(p.balanceDue ?? 0)} sub="across active projects" />
          ) : (
            <Chip icon={<Package />} label="Open work" value={`${(p.openDeliverables ?? 0) >= 8 ? "8+" : (p.openDeliverables ?? 0)} ${p.openDeliverables === 1 ? "deliverable" : "deliverables"}`} sub="assigned to you" />
          )}
          <Chip
            icon={<Package />}
            label="Next delivery due"
            value={p.nextDelivery ? p.nextDelivery.name : "Nothing due"}
            sub={p.nextDelivery ? `${formatDate(p.nextDelivery.due_date)}${p.nextDelivery.project ? ` · ${p.nextDelivery.project}` : ""}` : "All clear"}
          />
        </div>
      </div>

      {venue && next && (
        <p className="mt-2 flex items-start gap-1.5 text-xs font-medium break-words text-muted-foreground">
          <MapPin aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          <span>{next.name} at {venue}</span>
        </p>
      )}

      <div className="mt-3">
        <p className="mb-1.5 text-xs font-medium text-muted-foreground">{markers.length === 0 ? "No events today" : `Today · ${markers.length} ${markers.length === 1 ? "event" : "events"}`}</p>
        <div className="relative h-8 rounded-full bg-chart-track">
          <div aria-hidden className="absolute inset-x-3 top-1/2 h-px bg-border" />
          <ul aria-label="Today's events on the day strip" className="absolute inset-x-3 inset-y-0">
            {markers.map((m, i) => (
              <li key={i} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${m.timed ? m.percent : 4 + i * 3}%` }}>
                <span className="block size-3 rounded-full bg-primary ring-2 ring-white" title={m.label} />
                <span className="sr-only">{m.label}</span>
              </li>
            ))}
          </ul>
          <div aria-hidden className="absolute inset-y-0 inset-x-3">
            <div className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold ring-2 ring-white" style={{ left: `${nowPct}%` }} />
          </div>
        </div>
        {/* hour labels sit under the strip, so the first one never collides with the "now" marker */}
        <div aria-hidden className="relative mx-3 mt-1 h-3.5">
          {[6, 9, 12, 15, 18, 21].map((h) => (
            <span key={h} className="absolute top-0 text-[10px] leading-none text-muted-foreground" style={{ left: `${((h - DAY_FROM_HOUR) / (DAY_TO_HOUR - DAY_FROM_HOUR)) * 100}%`, transform: "translateX(-50%)" }}>
              {h > 12 ? h - 12 : h}
              {h >= 12 ? "p" : "a"}
            </span>
          ))}
        </div>
        <p className="sr-only">Now: {asOf}</p>
      </div>
    </section>
  );
}
