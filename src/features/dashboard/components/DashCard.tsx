import Link from "next/link";
import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";

/** One dashboard card: grey title, "View all" link, then its content. */
export function DashCard({ title, href, linkLabel = "View all", children }: { title: string; href?: string; linkLabel?: string; children: ReactNode }) {
  return (
    <Card>
      <CardContent className="h-full gap-3">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <h2 className="text-base font-bold tracking-tight whitespace-nowrap">{title}</h2>
          {href && (
            <Link href={href} className="rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors hover:bg-muted">
              {linkLabel} →
            </Link>
          )}
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

/** A number with a grey label under it. */
export function MiniStat({ label, value, danger }: { label: string; value: string | number; danger?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className={`text-2xl font-medium tracking-tight tabular-nums ${danger ? "text-status-red-fg" : ""}`}>{value}</span>
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  );
}

export function EmptyLine({ children }: { children: ReactNode }) {
  return <p className="subcard p-3 text-sm text-muted-foreground">{children}</p>;
}
