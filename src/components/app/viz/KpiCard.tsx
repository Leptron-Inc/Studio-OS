import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * KPI card: white, hairline border, very soft shadow, a small neutral icon chip and a muted title. `hero` (at most one per screen)
 * gets the barely-there gold tint; every other card stays plain white. Meaning is carried by the icon chip and small status dots,
 * never by the card fill (docs/DESIGN.md).
 */
export function KpiCard({ title, icon: Icon, hero, className, children }: { title: string; icon: LucideIcon; hero?: boolean; className?: string; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      className={cn("lift flex min-h-40 flex-col justify-between gap-3 rounded-card border p-5 shadow-card", hero ? "bg-gold-tint" : "bg-card", className)}
    >
      <div className="flex items-center gap-2.5">
        <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full border bg-white text-foreground">
          <Icon className="size-4" />
        </span>
        <p className="text-sm font-semibold text-muted-foreground">{title}</p>
      </div>
      {children}
    </section>
  );
}
