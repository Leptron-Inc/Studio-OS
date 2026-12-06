import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { heatLevel, heatmapGrid } from "../stats";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LEVEL = ["bg-chart-heat-0", "bg-chart-heat-1", "bg-chart-heat-2", "bg-chart-heat-3", "bg-chart-heat-4"] as const;

/** Events per day for the last 12 weeks (Mon–Sun rows, one column per week). */
export function EventsHeatmap({ dates, today }: { dates: string[]; today: string }) {
  const grid = heatmapGrid(dates, today);
  return (
    <Card>
      <CardContent className="gap-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-medium text-muted-foreground">Events per day, last 12 weeks</span>
          <span className="text-2xl font-medium tracking-tight tabular-nums">
            {grid.total} {grid.total === 1 ? "event" : "events"}
          </span>
        </div>
        <div className="flex gap-2">
          <div className="grid shrink-0 grid-rows-7 gap-1 pr-1 text-xs leading-none text-muted-foreground" aria-hidden>
            {DAYS.map((d) => (
              <span key={d} className="flex h-4 items-center">
                {d}
              </span>
            ))}
          </div>
          <div className="grid min-w-0 flex-1 grid-flow-col auto-cols-fr grid-rows-1 gap-1" role="img" aria-label={`${grid.total} events in the last 12 weeks`}>
            {grid.columns.map((col) => (
              <div key={col[0]!.date} className="grid grid-rows-7 gap-1">
                {col.map((d) => (
                  <span
                    key={d.date}
                    title={`${formatDate(d.date)}: ${d.count} ${d.count === 1 ? "event" : "events"}`}
                    className={cn("block h-4 rounded-[4px]", LEVEL[heatLevel(d.count, grid.max)], d.future && d.count === 0 && "opacity-50")}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-end gap-1.5 text-xs text-muted-foreground" aria-hidden>
          Less
          {LEVEL.map((c) => (
            <span key={c} className={cn("size-3 rounded-[4px]", c)} />
          ))}
          More
        </div>
      </CardContent>
    </Card>
  );
}
