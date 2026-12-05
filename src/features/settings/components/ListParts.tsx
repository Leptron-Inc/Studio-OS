import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Column headings on desktop, aligned with SortableRow (handle on the left, 3 buttons on the right: 32px each, 44px on touch). */
export function ListHeader({ grid, children }: { grid: string; children: ReactNode }) {
  return (
    <div className="hidden items-center gap-2 px-1 pb-1 text-xs font-medium text-muted-foreground sm:flex">
      <span className="w-6 shrink-0" />
      <div className={cn("grid flex-1 gap-2", grid)}>{children}</div>
      <span className="w-[104px] shrink-0 pointer-coarse:w-[136px]" />
    </div>
  );
}

/** Per-field label on phones (desktop uses ListHeader). */
export function Cell({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={htmlFor} className="text-xs text-muted-foreground sm:sr-only">
        {label}
      </label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
