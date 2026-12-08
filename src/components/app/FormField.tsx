import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Label + control + hint/error. Pass the control's id as htmlFor. */
export function FormField({
  label,
  htmlFor,
  required,
  hint,
  error,
  uncertain,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: ReactNode;
  error?: string;
  /** Pre-filled by a guess (e.g. from a pasted chat): highlighted so the person checks it. */
  uncertain?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", uncertain && "-m-2 rounded-lg bg-status-amber p-2", className)} data-uncertain={uncertain ? "true" : undefined}>
      <Label htmlFor={htmlFor}>
        {label}
        {required && <span className="text-destructive">*</span>}
      </Label>
      {children}
      {uncertain && !error && <p className="text-xs font-medium text-status-amber-fg">Not sure about this one. Please check it.</p>}
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}
