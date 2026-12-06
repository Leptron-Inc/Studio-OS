import Link from "next/link";
import { cn } from "@/lib/utils";

/** Segmented toggle made of links (URL state): soft grey track, white active pill. */
export function SegmentedLinks({ items, label }: { items: { label: string; href: string; active: boolean }[]; label: string }) {
  return (
    <nav aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-lg bg-muted p-0.5">
      {items.map((i) => (
        <Link
          key={i.label}
          href={i.href}
          aria-current={i.active ? "true" : undefined}
          className={cn(
            "inline-flex h-8 items-center rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors pointer-coarse:min-h-10",
            i.active ? "bg-white text-foreground shadow-button" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
