import { AlertTriangle, CheckCircle2, Circle, Eye, Layers, Pencil } from "lucide-react";
import { StatTile } from "@/components/app/StatTile";
import type { Stats } from "../queries";

/** Six tiles: total, not started, editing, review, ready, overdue (red when there is any). */
export function StatTiles({ stats }: { stats: Stats }) {
  return (
    <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      <StatTile icon={Layers} label="Total" value={stats.total} />
      <StatTile icon={Circle} label="Not started" value={stats.not_started} />
      <StatTile icon={Pencil} label="Editing" value={stats.in_progress} />
      <StatTile icon={Eye} label="Review" value={stats.review} />
      <StatTile icon={CheckCircle2} label="Ready" value={stats.done} />
      <StatTile icon={AlertTriangle} label="Overdue" value={stats.overdue} danger={stats.overdue > 0} />
    </div>
  );
}
