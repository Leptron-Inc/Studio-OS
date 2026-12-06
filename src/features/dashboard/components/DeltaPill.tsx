import { cn } from "@/lib/utils";

/** "+8.4%" / "-2.1%" pill. Renders nothing when there is nothing to compare against. */
export function DeltaPill({ value, className }: { value: number | null; className?: string }) {
  if (value === null) return null;
  const up = value >= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-pill px-1.5 py-0.5 text-sm font-medium tabular-nums",
        up ? "bg-status-green text-status-green-fg" : "bg-status-red text-status-red-fg",
        className,
      )}
    >
      {up ? "+" : "−"}
      {Math.abs(value)}%
    </span>
  );
}
