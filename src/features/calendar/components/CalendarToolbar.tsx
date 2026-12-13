import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { shiftAnchor, monthTitle, weekTitle } from "../range";
import { calendarHref, type CalendarParams } from "../schemas";
import { LinkButton } from "@/components/app/LinkButton";

/** Prev / next / Today, the title, Month | Week, and the archived toggle. All links, so it works without client state. */
export function CalendarToolbar({ params, today, extra }: { params: CalendarParams; today: string; extra?: React.ReactNode }) {
  const href = (p: Partial<CalendarParams>) => calendarHref({ ...params, ...p }, today);
  const title = params.view === "week" ? weekTitle(params.date) : monthTitle(params.date);
  return (
    <div className="mb-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto min-w-0 text-lg font-semibold tracking-tight" aria-live="polite">
          {title}
        </h2>
        <div className="flex items-center gap-1">
          <LinkButton href={href({ date: shiftAnchor(params.view, params.date, -1) })} variant="outline" size="icon" aria-label="Previous">
            <ChevronLeft />
          </LinkButton>
          <LinkButton href={href({ date: today })} variant="outline">
            Today
          </LinkButton>
          <LinkButton href={href({ date: shiftAnchor(params.view, params.date, 1) })} variant="outline" size="icon" aria-label="Next">
            <ChevronRight />
          </LinkButton>
        </div>
      </div>
      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] mask-r-from-90% md:mx-0 md:px-0 md:mask-none [&>*]:shrink-0">
        <div className="inline-flex rounded-lg border p-0.5" role="group" aria-label="View">
          {(["month", "week"] as const).map((v) => (
            <Link
              key={v}
              href={href({ view: v })}
              aria-current={params.view === v ? "true" : undefined}
              className={cn(
                "inline-flex min-h-8 items-center rounded-md px-3 text-sm font-medium pointer-coarse:min-h-10",
                params.view === v ? "bg-subcard text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {v === "month" ? "Month" : "Week"}
            </Link>
          ))}
        </div>
        <Link
          href={href({ archived: !params.archived })}
          className="inline-flex min-h-8 items-center rounded-lg border px-3 text-sm text-muted-foreground hover:bg-muted pointer-coarse:min-h-10"
          aria-pressed={params.archived}
        >
          {params.archived ? "Hide archived" : "Show archived"}
        </Link>
        {extra}
      </div>
    </div>
  );
}
