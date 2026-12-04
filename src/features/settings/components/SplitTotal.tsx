import { CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const fmt = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(2)}%`;

/** Running total for the payment split: green at 100%, amber under, red over. */
export function SplitTotal({ total }: { total: number }) {
  const diff = Math.round((100 - total) * 100) / 100;
  const done = diff === 0;
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center gap-1.5 font-medium tabular-nums",
        done ? "text-status-green-fg" : diff > 0 ? "text-status-amber-fg" : "text-destructive",
      )}
    >
      {done ? <CheckCircle2 className="size-4" /> : <AlertCircle className="size-4" />}
      Total {fmt(total)}
      {!done && (
        <span className="font-normal">
          · {diff > 0 ? `${fmt(diff)} left to assign` : `${fmt(-diff)} over`}
        </span>
      )}
    </span>
  );
}
