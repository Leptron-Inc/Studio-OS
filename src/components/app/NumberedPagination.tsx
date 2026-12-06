import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Page numbers to show: always first and last, a window around the current page, "…" in the gaps. */
export function pageWindow(page: number, pages: number): (number | "gap")[] {
  const keep = new Set([1, pages, page - 1, page, page + 1]);
  const nums = [...keep].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1]! > 1) out.push("gap");
    out.push(n);
  });
  return out;
}

/** Rounded "Previous  1 2 3 … N  Next" links that keep the other query params. */
export function NumberedPagination({ basePath, page, total, pageSize, params }: { basePath: string; page: number; total: number; pageSize: number; params: Record<string, string> }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const next = new URLSearchParams(params);
    if (p > 1) next.set("page", String(p));
    else next.delete("page");
    const qs = next.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  const btn = (disabled?: boolean) => cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-full", disabled && "pointer-events-none opacity-50");
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm text-muted-foreground">
      <span className="tabular-nums">
        {first}–{last} of {total}
      </span>
      {pages > 1 && (
        <nav aria-label="Pagination" className="flex flex-wrap items-center gap-1.5">
          <Link href={href(page - 1)} className={btn(page <= 1)} aria-disabled={page <= 1} aria-label="Previous page">
            <ChevronLeft />
            Previous
          </Link>
          {pageWindow(page, pages).map((n, i) =>
            n === "gap" ? (
              <span key={`g${i}`} aria-hidden>
                …
              </span>
            ) : (
              <Link key={n} href={href(n)} aria-current={n === page ? "page" : undefined} className={cn(btn(), "min-w-8 px-2", n === page && "border-primary bg-primary text-primary-foreground hover:bg-primary/90")}>
                {n}
              </Link>
            ),
          )}
          <Link href={href(page + 1)} className={btn(page >= pages)} aria-disabled={page >= pages} aria-label="Next page">
            Next
            <ChevronRight />
          </Link>
        </nav>
      )}
    </div>
  );
}
