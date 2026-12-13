import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CountUp } from "./CountUp";
import { formatCount, type CountFormat } from "./countFormat";

/**
 * A headline number in dot-matrix digits (Doto). Digits and commas only; the rupee sign or a unit goes beside it in the UI font
 * (`prefix`, `suffix`). The dots are `aria-hidden`; the real number is plain text for assistive technology. Use for at most 3 or 4
 * numbers per screen (the four dashboard KPIs), at 40px or larger. Every one sits in the same fixed 44px row, so all of them share one size and baseline.
 */
export function DotNumber({
  value,
  format = "int",
  prefix,
  suffix,
  label,
  className,
}: {
  value: number;
  format?: CountFormat;
  /** Set in the UI font before the dots, e.g. "₹" */
  prefix?: ReactNode;
  suffix?: ReactNode;
  /** Spoken text, when it should differ from prefix + number + suffix */
  label?: string;
  className?: string;
}) {
  const spoken = label ?? `${typeof prefix === "string" ? prefix : ""}${formatCount(value, format)}${typeof suffix === "string" ? ` ${suffix}` : ""}`;
  return (
    <span className={cn("inline-flex h-11 items-baseline gap-1.5", className)}>
      <span className="sr-only">{spoken}</span>
      <span aria-hidden className="inline-flex items-baseline gap-1.5">
        {prefix && <span className="text-2xl leading-none font-semibold">{prefix}</span>}
        <span className="font-dot text-[2.75rem] leading-none font-black tabular-nums">
          <CountUp value={value} format={format} />
        </span>
        {suffix && <span className="text-base font-medium">{suffix}</span>}
      </span>
    </span>
  );
}
