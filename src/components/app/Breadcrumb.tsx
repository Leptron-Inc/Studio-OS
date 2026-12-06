"use client";

import { ChevronRight } from "lucide-react";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "./nav";

/** "Studio name › Page". The page is the nav section the current path is in. */
export function Breadcrumb({ studioName }: { studioName: string }) {
  const pathname = usePathname();
  const section = [...NAV_ITEMS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((i) => (i.href === "/app" ? pathname === "/app" : pathname.startsWith(i.href)));
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
      <span className="truncate">{studioName}</span>
      {section && (
        <>
          <ChevronRight className="size-3 shrink-0" aria-hidden />
          <span className="truncate text-foreground">{section.label}</span>
        </>
      )}
    </nav>
  );
}
