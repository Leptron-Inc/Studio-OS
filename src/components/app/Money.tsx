import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

export function Money({
  value,
  className,
}: {
  value: number | string | null | undefined;
  className?: string;
}) {
  return <span className={cn("tabular-nums", className)}>{formatMoney(value)}</span>;
}
