import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Whole-rupee input with a ₹ prefix. Use with register(name, { valueAsNumber: true }). */
export function MoneyInput({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-sm text-muted-foreground">
        ₹
      </span>
      <Input
        type="number"
        inputMode="numeric"
        min={0}
        step={1}
        className={cn("pl-6 tabular-nums", className)}
        {...props}
      />
    </div>
  );
}
