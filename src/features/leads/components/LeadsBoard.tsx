import Link from "next/link";
import { Avatar } from "@/components/app/Avatar";
import { StatusBadge } from "@/components/app/StatusBadge";
import { formatDate } from "@/lib/dates";
import { LEAD_STATUSES, sourceLabel } from "../constants";
import type { LeadRow } from "../queries";
import { FollowUpText } from "./FollowUpText";

/**
 * Pipeline board: one column per stage, a card per enquiry. Read-only view of the same rows the
 * list shows (same filters, same page); a card opens the detail drawer. Status changes stay in the drawer.
 */
export function LeadsBoard({ rows, params }: { rows: LeadRow[]; params: Record<string, string> }) {
  const hrefFor = (id: string) => `/app/enquiries?${new URLSearchParams({ ...params, lead: id }).toString()}`;
  return (
    <div className="relative -mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 xl:mx-0 xl:overflow-visible xl:px-0">
      <div className="grid min-w-max grid-cols-5 items-start gap-3 xl:min-w-0" aria-label="Enquiry pipeline">
        {LEAD_STATUSES.map((status) => {
          const list = rows.filter((r) => r.status === status);
          return (
            <section key={status} className="flex w-64 flex-col gap-2 rounded-card border bg-card p-2 shadow-card xl:w-auto" aria-label={`${status} enquiries`}>
              <h3 className="flex items-center justify-between px-2 pt-1">
                <StatusBadge status={status} />
                <span className="text-sm text-muted-foreground tabular-nums">{list.length}</span>
              </h3>
              {list.length === 0 ? (
                <p className="subcard px-3 py-4 text-sm text-muted-foreground">None</p>
              ) : (
                list.map((r) => (
                  <Link
                    key={r.id}
                    href={hrefFor(r.id)}
                    scroll={false}
                    className="subcard flex flex-col gap-2 p-3 text-sm transition-shadow hover:shadow-button focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <span className="flex items-center gap-2.5">
                      <Avatar name={r.name} className="size-7" />
                      <span className="min-w-0">
                        <span className="block font-medium break-words">{r.name}</span>
                        {r.partner_name && <span className="block text-xs break-words text-muted-foreground">&amp; {r.partner_name}</span>}
                      </span>
                    </span>
                    <span className="text-muted-foreground">
                      {[r.wedding_date && formatDate(r.wedding_date), r.city].filter(Boolean).join(" · ") || "No date yet"}
                    </span>
                    <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                      <span className="whitespace-nowrap">{sourceLabel(r.source)}</span>
                      {r.follow_up_on && (
                        <span className="whitespace-nowrap">
                          Follow up <FollowUpText date={r.follow_up_on} closed={status === "won" || status === "lost"} />
                        </span>
                      )}
                    </span>
                  </Link>
                ))
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
