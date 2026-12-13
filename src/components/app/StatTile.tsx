import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";

/** Small KPI tile: icon chip, grey label, 24px value, optional pill. */
export function StatTile({ icon: Icon, label, value, pill, danger, className }: { icon: LucideIcon; label: string; value: string | number; pill?: ReactNode; danger?: boolean; className?: string }) {
  return (
    <Card className={className}>
      <CardContent className="gap-3">
        <span className="flex size-8 items-center justify-center rounded-lg bg-white text-muted-foreground shadow-button" aria-hidden>
          <Icon className="size-4" />
        </span>
        <div className="flex flex-col gap-0.5">
          <span className={danger ? "text-sm font-medium text-status-red-fg" : "text-sm font-medium text-muted-foreground"}>{label}</span>
          <span className="flex flex-wrap items-center gap-2">
            <span className={`text-2xl font-medium tracking-tight tabular-nums ${danger ? "text-status-red-fg" : ""}`}>{value}</span>
            {pill}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
