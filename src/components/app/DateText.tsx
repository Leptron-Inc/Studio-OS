import { formatDate } from "@/lib/dates";

export function DateText({
  value,
  className,
}: {
  value: string | Date | null | undefined;
  className?: string;
}) {
  return <span className={className}>{formatDate(value)}</span>;
}
