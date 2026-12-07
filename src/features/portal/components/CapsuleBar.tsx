/** Thin capsule progress bar (DESIGN.md): lime fill on a grey track. */
export function CapsuleBar({ percent, label }: { percent: number; label: string }) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p} aria-label={label} className="h-2 w-full overflow-hidden rounded-pill bg-chart-track">
      <div className="h-full rounded-pill bg-chart-lime" style={{ width: `${p}%` }} />
    </div>
  );
}
