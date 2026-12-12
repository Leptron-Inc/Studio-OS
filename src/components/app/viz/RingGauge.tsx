import type { ReactNode } from "react";

/** Ring gauge for a 0 to 100 percentage. The ring grows in once (CSS); the figure is printed in the middle as text. */
export function RingGauge({ percent, size = 72, stroke = 8, label, children }: { percent: number; size?: number; stroke?: number; label: string; children?: ReactNode }) {
  const p = Math.max(0, Math.min(100, percent));
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${Math.round(p)}%`}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--chart-track)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--chart-ring-1)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={len} strokeDashoffset={len * (1 - p / 100)} className="ring-grow" style={{ ["--ring-len" as string]: len }}
        />
      </svg>
      <div aria-hidden className="absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums">{children ?? `${Math.round(p)}%`}</div>
    </div>
  );
}
