import { Money } from "@/components/app/Money";
import { cn } from "@/lib/utils";

/** An amount in a small grey rounded chip (tables). `tone="in"` is a positive green chip. */
export function AmountChip({ value, tone = "neutral", className }: { value: number | string; tone?: "neutral" | "in" | "out"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-pill px-1.5 py-0.5 text-sm font-medium tabular-nums",
        tone === "in" && "bg-status-green text-status-green-fg",
        tone === "out" && "bg-status-red text-status-red-fg",
        tone === "neutral" && "bg-muted text-foreground",
        className,
      )}
    >
      <Money value={Number(value)} />
    </span>
  );
}
