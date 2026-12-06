import Link from "next/link";
import { Inbox } from "lucide-react";
import { StatusBadge } from "@/components/app/StatusBadge";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { DashboardData } from "../queries";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

/** The latest enquiries as small people cards. Each opens the enquiry drawer. */
export function RecentEnquiries({ leads }: { leads: DashboardData["recentLeads"] }) {
  return (
    <Card>
      <CardContent className="gap-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium text-muted-foreground">Recent enquiries</span>
            <span className="text-2xl font-medium tracking-tight tabular-nums">{leads.length === 0 ? "None yet" : `Latest ${leads.length}`}</span>
          </div>
          <Link href="/app/enquiries" className="text-sm font-medium text-primary hover:underline">
            View all
          </Link>
        </div>
        {leads.length === 0 ? (
          <div className="subcard flex items-center gap-3 p-4 text-sm text-muted-foreground">
            <Inbox className="size-4 shrink-0" aria-hidden />
            New enquiries from your form or a pasted chat will show up here.
          </div>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {leads.map((l) => (
              <li key={l.id}>
                <Link href={`/app/enquiries?lead=${l.id}`} className={cn("subcard flex h-full flex-col gap-2 p-3 transition-colors hover:bg-white/60")}>
                  <span className="flex items-center gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-status-blue text-xs font-medium text-status-blue-fg" aria-hidden>
                      {initials(l.name) || "?"}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm leading-tight font-medium">
                        {l.name}
                        {l.partner_name && <span className="font-normal text-muted-foreground"> &amp; {l.partner_name}</span>}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">Received {formatDate(l.created_at)}</span>
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={l.status} />
                    {(l.wedding_date || l.city) && (
                      <span className="truncate rounded-pill bg-muted px-1.5 py-0.5 text-sm font-medium text-muted-foreground">
                        {[l.wedding_date && formatDate(l.wedding_date), l.city].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
