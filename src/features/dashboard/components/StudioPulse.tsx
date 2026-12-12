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

function Chip({ icon, label, value, sub, className }: { icon: ReactNode; label: string; value: string; sub?: string; className: string }) {
  return (
    <div className={`glass absolute flex w-[47%] min-w-0 flex-col gap-0.5 rounded-2xl p-2.5 ${className}`}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <span aria-hidden className="text-gold-ink-soft [&_svg]:size-3.5">{icon}</span>
        {label}
      </p>
      <p className="truncate text-sm leading-snug font-semibold">{value}</p>
      {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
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
    <section aria-labelledby="pulse-title" className="mesh grad-amber relative overflow-hidden rounded-card p-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <h2 id="pulse-title" className="text-base font-bold tracking-tight">Studio Pulse</h2>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-2.5 py-1 text-xs font-semibold text-status-green-fg">
          <span aria-hidden className="live-dot size-2 rounded-full bg-[#2EA05A]" />
          Live · as of {asOf}
        </span>
      </div>

      <div className="relative mx-auto mt-2 aspect-[5/6] w-full max-w-[420px]">
        {/* hairlines from each callout to the orbit ring */}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full">
          {[["44", "17", "39", "36"], ["56", "17", "61", "36"], ["44", "83", "39", "64"], ["56", "83", "61", "64"]].map(([x1, y1, x2, y2]) => (
            <line key={`${x1}${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#231A10" strokeOpacity="0.28" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        <Aperture className="absolute top-1/2 left-1/2 w-[68%] -translate-x-1/2 -translate-y-1/2" />

        <Chip
          className="top-0 left-0"
          icon={<CalendarClock />}
          label="Next event"
          value={next ? next.name : "Nothing this week"}
          sub={next ? `${dayWord(next.date, p.today)}${next.start_time ? ` · ${clock(next.start_time)}` : ""}` : "Enjoy the quiet"}
        />
        {venue && next && (
          <span className="sr-only">Venue: {venue}</span>
        )}
        {studio ? (
          <Chip
            className="top-0 right-0"
            icon={<Users />}
            label="Crew on site"
            value={todays.length === 0 ? "No shoots today" : `${p.crewToday ?? 0} ${p.crewToday === 1 ? "person" : "people"}`}
            sub={todays.length === 0 ? "Crew free" : `${todays.length} ${todays.length === 1 ? "event" : "events"} today`}
          />
        ) : (
          <Chip
            className="top-0 right-0"
            icon={<Users />}
            label="Your day"
            value={todays.length === 0 ? "No shoots today" : `${todays.length} ${todays.length === 1 ? "event" : "events"}`}
            sub={todays.length === 0 ? "Day off" : todays[0].name}
          />
        )}
        {studio ? (
          <Chip className="bottom-0 left-0" icon={<Wallet />} label="Balance due" value={formatMoney(p.balanceDue ?? 0)} sub="across active projects" />
        ) : (
          <Chip className="bottom-0 left-0" icon={<Package />} label="Open work" value={`${(p.openDeliverables ?? 0) >= 8 ? "8+" : (p.openDeliverables ?? 0)} ${p.openDeliverables === 1 ? "deliverable" : "deliverables"}`} sub="assigned to you" />
        )}
        <Chip
          className="right-0 bottom-0"
          icon={<Package />}
          label="Next delivery due"
          value={p.nextDelivery ? p.nextDelivery.name : "Nothing due"}
          sub={p.nextDelivery ? `${formatDate(p.nextDelivery.due_date)}${p.nextDelivery.project ? ` · ${p.nextDelivery.project}` : ""}` : "All clear"}
        />
      </div>

      {venue && next && (
        <p className="mt-1 flex items-center gap-1.5 truncate text-xs font-medium text-gold-ink-soft">
          <MapPin aria-hidden className="size-3.5 shrink-0" />
          <span className="truncate">{next.name} at {venue}</span>
        </p>
      )}

      <div className="mt-3">
        <p className="mb-1 text-xs font-medium text-gold-ink-soft">{markers.length === 0 ? "No events today" : `Today · ${markers.length} ${markers.length === 1 ? "event" : "events"}`}</p>
        <div className="relative h-9 rounded-full bg-white/60 px-3">
          <div aria-hidden className="absolute inset-x-3 top-1/2 h-px bg-[#231A10]/20" />
          {[6, 9, 12, 15, 18, 21].map((h) => (
            <span key={h} aria-hidden className="absolute top-full -mt-[1.05rem] text-[10px] text-gold-ink-soft" style={{ left: `calc(0.75rem + (100% - 1.5rem) * ${(h - DAY_FROM_HOUR) / (DAY_TO_HOUR - DAY_FROM_HOUR)})`, transform: "translateX(-50%)" }}>
              {h > 12 ? h - 12 : h}
              {h >= 12 ? "p" : "a"}
            </span>
          ))}
          <ul aria-label="Today's events on the day strip" className="absolute inset-x-3 inset-y-0">
            {markers.map((m, i) => (
              <li key={i} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${m.timed ? m.percent : 4 + i * 3}%` }}>
                <span className="block size-3 rounded-full bg-[#231A10] ring-2 ring-white" title={m.label} />
                <span className="sr-only">{m.label}</span>
              </li>
            ))}
          </ul>
          <div aria-hidden className="absolute inset-y-1 w-0.5 rounded-full bg-[#C43D2E]" style={{ left: `calc(0.75rem + (100% - 1.5rem) * ${nowPct / 100})` }}>
            <span className="absolute -top-0.5 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-[#C43D2E]" />
          </div>
        </div>
        <p className="sr-only">Now: {asOf}</p>
      </div>
    </section>
  );
}
