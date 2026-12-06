import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { shiftAnchor, monthTitle, weekTitle } from "../range";
import { calendarHref, type CalendarParams } from "../schemas";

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
          <Button variant="outline" size="icon" nativeButton={false} render={<Link href={href({ date: shiftAnchor(params.view, params.date, -1) })} />} aria-label="Previous">
            <ChevronLeft />
          </Button>
          <Button variant="outline" nativeButton={false} render={<Link href={href({ date: today })} />}>
            Today
          </Button>
          <Button variant="outline" size="icon" nativeButton={false} render={<Link href={href({ date: shiftAnchor(params.view, params.date, 1) })} />} aria-label="Next">
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border p-0.5" role="group" aria-label="View">
          {(["month", "week"] as const).map((v) => (
            <Link
              key={v}
              href={href({ view: v })}
              aria-current={params.view === v ? "true" : undefined}
              className={cn(
                "inline-flex min-h-8 items-center rounded-md px-3 text-sm font-medium pointer-coarse:min-h-10",
                params.view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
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
