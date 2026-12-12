import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type KpiTone = "amber" | "rose" | "lavender" | "sage";

/** Gradient KPI card: dark ink on a light golden-hour gradient (AA, see goldenHour.test.ts). `mesh` adds the blurred blobs and grain. */
export function KpiCard({ tone, title, mesh, className, children }: { tone: KpiTone; title: string; mesh?: boolean; className?: string; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      className={cn(`grad-${tone}`, mesh && "mesh", "lift relative flex min-h-40 flex-col justify-between gap-3 overflow-hidden rounded-card p-5 shadow-card", className)}
    >
      <p className="text-sm font-semibold text-gold-ink-soft">{title}</p>
      {children}
    </section>
  );
}
