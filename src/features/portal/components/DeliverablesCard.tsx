import { ExternalLink } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DELIVERABLE_STATUS_LABELS, DELIVERABLE_STATUSES } from "@/features/post-production/constants";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Portal } from "../schemas";

/** Only http(s) links ever become a link, whatever the database holds. */
export function safeGalleryUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Each deliverable as a four-step progress: Not started, Editing, Review, Ready. */
export function DeliverablesCard({ deliverables }: { deliverables: Portal["deliverables"] }) {
  if (deliverables.length === 0) return null;
  return (
    <section className="flex flex-col gap-3 break-inside-avoid rounded-card border bg-card p-5 shadow-card" aria-labelledby="deliverables-h">
      <h2 id="deliverables-h" className="font-serif text-xl font-semibold">Your photos &amp; films</h2>
      <ul className="flex flex-col divide-y">
        {deliverables.map((d, i) => {
          const step = DELIVERABLE_STATUSES.indexOf(d.status);
          const gallery = safeGalleryUrl(d.gallery_url);
          return (
            <li key={i} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0" data-testid="portal-deliverable">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold">{d.name}</h3>
                  {d.spec && <p className="text-sm text-muted-foreground">{d.spec}</p>}
                </div>
                <span className={cn("shrink-0 rounded-pill px-2 py-0.5 text-sm font-medium", d.status === "done" ? "bg-status-green text-status-green-fg" : "bg-muted text-foreground")}>
                  {DELIVERABLE_STATUS_LABELS[d.status]}
                </span>
              </div>
              <ol className="flex gap-1" aria-label={`Progress: ${DELIVERABLE_STATUS_LABELS[d.status]}`}>
                {DELIVERABLE_STATUSES.map((s, n) => (
                  <li key={s} className="flex-1" aria-current={n === step ? "step" : undefined}>
                    <span className={cn("block h-2 rounded-pill", n <= step ? "bg-chart-fill" : "bg-chart-track")} />
                    <span className={cn("mt-1 block text-center text-xs", n === step ? "font-medium text-foreground" : "text-muted-foreground")}>{DELIVERABLE_STATUS_LABELS[s]}</span>
                  </li>
                ))}
              </ol>
              {d.due_date && d.status !== "done" && <p className="text-sm text-muted-foreground">Expected {formatDate(d.due_date)}</p>}
              {gallery && d.status !== "not_started" && (
                <a href={gallery} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ size: "lg" }), "h-11 self-start")}>
                  Open gallery <ExternalLink />
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
