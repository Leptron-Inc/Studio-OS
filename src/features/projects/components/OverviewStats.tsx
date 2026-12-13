import { CalendarDays, IndianRupee, ListChecks, Users } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { StatusBadge } from "@/components/app/StatusBadge";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { nextPayment } from "../status";
import { CrewBadge } from "./ProjectBadges";

function Stat({ icon: Icon, label, children, href, className }: { icon: typeof Users; label: string; children: ReactNode; href?: string; className?: string }) {
  const body = (
    <CardContent className="flex flex-col gap-1">
      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="size-3.5" /> {label}
      </span>
      <div className="text-sm">{children}</div>
    </CardContent>
  );
  return (
    <Card size="sm" className={cn(href && "transition-colors hover:bg-muted/40", className)}>
      {href ? (
        <Link href={href} className="block h-full">
          {body}
        </Link>
      ) : (
        body
      )}
    </Card>
  );
}

type Next = { name: string; date: string | null; start_time?: string | null; venue?: string | null; city?: string | null } | null;

/** Status, total, next payment, next event, crew. Money stats only when `money` is passed. */
export function OverviewStats({
  projectId,
  status,
  next,
  crew,
  eventCount,
  money,
}: {
  projectId: string;
  status: string;
  next: Next;
  crew: { assigned: number; total: number };
  eventCount: number;
  money: { total: number; nextPayment: ReturnType<typeof nextPayment>; hasSchedule: boolean } | null;
}) {
  const np = money?.nextPayment;
  // Small tiles: equal height in a row (grid stretch), filled evenly. 2 columns (the last tile spans both); 3 from xl, with
  // Crew moved up so the long "next payment" tile spans two columns beside Next event.
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
      <Stat icon={ListChecks} label="Status" className="xl:order-1">
        <StatusBadge status={status} />
      </Stat>
      {money && (
        <Stat icon={IndianRupee} label="Total" className="xl:order-2">
          <span className="text-lg font-semibold tabular-nums">{formatMoney(money.total)}</span>
        </Stat>
      )}
      {money && (
        <Stat icon={IndianRupee} label="Next payment due" className="xl:order-4 xl:col-span-2">
          {np ? (
            <span className={cn("flex flex-wrap items-baseline gap-x-2", np.overdue && "text-status-red-fg")}>
              <span className="text-lg font-semibold tabular-nums">{formatMoney(np.owed)}</span>
              <span className="text-muted-foreground">
                {np.name}
                {np.due_date && <> · {np.overdue ? "was due" : "due"} {formatDate(np.due_date)}</>}
              </span>
              {np.overdue && <StatusBadge status="overdue" />}
            </span>
          ) : (
            <span className="text-muted-foreground">{money.hasSchedule ? "All paid" : "No payment schedule yet"}</span>
          )}
        </Stat>
      )}
      <Stat icon={CalendarDays} label="Next event" href={`/app/projects/${projectId}/events`} className="xl:order-5">
        {next ? (
          <span className="flex flex-col">
            <span className="font-medium">
              {next.name} · {formatDate(next.date)}
            </span>
            {(next.venue || next.city) && <span className="text-muted-foreground">{[next.venue, next.city].filter(Boolean).join(", ")}</span>}
          </span>
        ) : (
          <span className="text-muted-foreground">{eventCount === 0 ? "No events yet" : "No upcoming events"}</span>
        )}
      </Stat>
      <Stat icon={Users} label="Crew" href={`/app/projects/${projectId}/crew`} className="col-span-2 xl:order-3 xl:col-span-1">
        <CrewBadge {...crew} />
      </Stat>
    </div>
  );
}
