import { formatDateTime } from "@/lib/dates";
import { LEAD_STATUS_LABELS, sourceLabel } from "../constants";
import type { LeadDetailData } from "../queries";

function describe(e: LeadDetailData["events"][number]): string {
  if (e.kind === "created") return `Enquiry received · ${sourceLabel(e.note ?? "manual")}`;
  const from = e.from_status ? LEAD_STATUS_LABELS[e.from_status] : "?";
  const to = e.to_status ? LEAD_STATUS_LABELS[e.to_status] : "?";
  return `${from} → ${to}`;
}

export function LeadActivity({ events }: { events: LeadDetailData["events"] }) {
  if (events.length === 0) return <p className="text-sm text-muted-foreground">No activity yet.</p>;
  return (
    <ol className="relative flex flex-col gap-4 border-l pl-4">
      {events.map((e) => (
        <li key={e.id} className="relative">
          <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-background bg-primary/60" />
          <p className="text-sm font-medium">{describe(e)}</p>
          {e.kind === "status_changed" && e.note && <p className="text-sm text-muted-foreground">{e.note}</p>}
          <p className="text-xs text-muted-foreground">
            {formatDateTime(e.created_at)}
            {e.actor && ` · ${e.actor}`}
          </p>
        </li>
      ))}
    </ol>
  );
}
