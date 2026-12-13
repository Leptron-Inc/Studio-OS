import Link from "next/link";
import { RingGauge } from "@/components/app/viz/RingGauge";
import { StatusBadge } from "@/components/app/StatusBadge";
import { formatDate } from "@/lib/dates";
import { conversionText } from "../cards";
import type { DashboardData } from "../queries";
import { DashCard, EmptyLine, MiniStat } from "./DashCard";

type Data = Extract<DashboardData, { kind: "data" }>;

/** New this week, follow-ups due, 30-day conversion, and the latest few enquiries. */
export function EnquiriesCard({ e }: { e: Data["enquiries"] }) {
  return (
    <DashCard title="Enquiries" href="/app/enquiries">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] items-start gap-x-3 gap-y-2">
        <MiniStat label="New this week" value={e.newThisWeek} />
        <MiniStat label="Follow-ups due" value={e.followUpsDue} danger={e.followUpsDue > 0} />
        {e.conversion === null ? (
          <MiniStat label={conversionText(e.won30, e.created30)} value="–" />
        ) : (
          <div className="flex min-w-0 flex-col gap-1">
            <RingGauge percent={e.conversion} size={44} stroke={6} label="Converted in 30 days" />
            <span className="text-sm text-muted-foreground">{conversionText(e.won30, e.created30)}</span>
          </div>
        )}
      </div>
      {e.recent.length === 0 ? (
        <EmptyLine>New enquiries from your form or a pasted chat will show up here.</EmptyLine>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {e.recent.map((l) => (
            <li key={l.id}>
              <Link href={`/app/enquiries?lead=${l.id}`} className="subcard flex items-center justify-between gap-2 p-2.5 transition-colors hover:bg-white/60">
                <span className="min-w-0">
                  <span className="block text-sm font-medium break-words">{l.name}{l.partner_name && <span className="font-normal text-muted-foreground"> &amp; {l.partner_name}</span>}</span>
                  <span className="block text-xs text-muted-foreground break-words">{[l.wedding_date && formatDate(l.wedding_date), l.city].filter(Boolean).join(" · ") || `Received ${formatDate(l.created_at)}`}</span>
                </span>
                <StatusBadge status={l.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashCard>
  );
}
