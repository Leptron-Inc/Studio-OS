import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import type { SlugStatus } from "../useSlugAvailability";

export function SlugStatusText({ status }: { status: SlugStatus }) {
  switch (status) {
    case "checking":
      return (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Loader2 className="size-3 animate-spin" /> Checking…
        </span>
      );
    case "available":
      return (
        <span className="flex items-center gap-1 text-xs text-status-green-fg">
          <CheckCircle2 className="size-3" /> Available
        </span>
      );
    case "taken":
      return (
        <span className="flex items-center gap-1 text-xs text-destructive">
          <XCircle className="size-3" /> Taken. Try another.
        </span>
      );
    case "invalid":
      return (
        <span className="text-xs text-destructive">
          3–41 characters: lowercase letters, numbers and hyphens
        </span>
      );
    case "error":
      return <span className="text-xs text-muted-foreground">Couldn&apos;t check right now</span>;
    default:
      return null;
  }
}
