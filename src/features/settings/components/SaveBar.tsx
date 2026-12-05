import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Sticky footer for settings forms: unsaved-changes note, Discard, and the Save button (children). */
export function SaveBar({
  dirty,
  onReset,
  message,
  sticky = true,
  children,
}: {
  dirty: boolean;
  onReset?: () => void;
  /** Overrides the default note, e.g. the payment split total */
  message?: ReactNode;
  /** false = plain footer inside a card (when a page has several forms) */
  sticky?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-end gap-3",
        sticky &&
          "sticky bottom-0 z-10 -mx-4 border-t bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:px-4",
      )}
    >
      <div className="mr-auto min-w-0 text-sm text-muted-foreground">
        {message ?? (dirty ? "You have unsaved changes" : "All changes saved")}
      </div>
      {dirty && onReset && (
        <Button type="button" variant="ghost" onClick={onReset}>
          Discard
        </Button>
      )}
      {children}
    </div>
  );
}
