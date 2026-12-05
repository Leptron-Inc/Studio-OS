import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Mobile number with a +91 prefix. Other countries can be typed with a leading "+". */
export function PhoneInput({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  return (
    <div
      className={cn(
        "flex min-h-9 items-center rounded-md border border-input shadow-xs focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-aria-invalid:border-destructive pointer-coarse:min-h-11",
        className,
      )}
    >
      <span className="shrink-0 border-r px-2.5 text-sm text-muted-foreground">+91</span>
      <input
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="98200 12345"
        className="min-w-0 flex-1 self-stretch bg-transparent px-2.5 text-base outline-none md:text-sm"
        {...props}
      />
    </div>
  );
}
