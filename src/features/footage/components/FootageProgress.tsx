import type { Progress } from "../progress";

/** Capsule progress bar with "12/14 recorded". */
export function FootageProgress({ progress, label = "recorded" }: { progress: Progress; label?: string }) {
  return (
    <div className="flex items-center gap-3">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={progress.total}
        aria-valuenow={progress.recorded}
        aria-label={`${progress.recorded} of ${progress.total} ${label}`}
        className="h-2 min-w-16 flex-1 overflow-hidden rounded-full bg-chart-track"
      >
        <div className="h-full rounded-full bg-chart-lime" style={{ width: `${progress.percent}%` }} />
      </div>
      <span className="text-sm font-medium whitespace-nowrap tabular-nums">
        {progress.recorded}/{progress.total} {label}
      </span>
    </div>
  );
}
