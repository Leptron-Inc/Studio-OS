import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LEADS_PAGE_SIZE } from "../constants";

export function LeadsPagination({
  page,
  total,
  params,
}: {
  page: number;
  total: number;
  params: Record<string, string>;
}) {
  const pages = Math.max(1, Math.ceil(total / LEADS_PAGE_SIZE));
  const first = total === 0 ? 0 : (page - 1) * LEADS_PAGE_SIZE + 1;
  const last = Math.min(page * LEADS_PAGE_SIZE, total);
  const href = (p: number) => {
    const next = new URLSearchParams(params);
    next.delete("lead");
    if (p > 1) next.set("page", String(p));
    else next.delete("page");
    const qs = next.toString();
    return qs ? `/app/enquiries?${qs}` : "/app/enquiries";
  };
  const btn = (disabled: boolean) =>
    cn(buttonVariants({ variant: "outline", size: "sm" }), disabled && "pointer-events-none opacity-50");

  return (
    <div className="mt-4 flex items-center justify-between gap-3 text-sm text-muted-foreground">
      <span className="tabular-nums">
        {first}–{last} of {total}
      </span>
      {pages > 1 && (
        <div className="flex gap-2">
          <Link href={href(page - 1)} className={btn(page <= 1)} aria-disabled={page <= 1} aria-label="Previous page">
            <ChevronLeft />
          </Link>
          <Link href={href(page + 1)} className={btn(page >= pages)} aria-disabled={page >= pages} aria-label="Next page">
            <ChevronRight />
          </Link>
        </div>
      )}
    </div>
  );
}
