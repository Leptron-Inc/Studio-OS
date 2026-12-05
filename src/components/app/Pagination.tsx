import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** "26–50 of 80" with previous/next links that keep the other query params. */
export function Pagination({
  basePath,
  page,
  total,
  pageSize,
  params,
  drop = [],
}: {
  basePath: string;
  page: number;
  total: number;
  pageSize: number;
  params: Record<string, string>;
  /** Params to remove when paging (e.g. an open drawer). */
  drop?: string[];
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  const href = (p: number) => {
    const next = new URLSearchParams(params);
    drop.forEach((k) => next.delete(k));
    if (p > 1) next.set("page", String(p));
    else next.delete("page");
    const qs = next.toString();
    return qs ? `${basePath}?${qs}` : basePath;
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
