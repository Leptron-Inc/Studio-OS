"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav";

const BOTTOM = ["/app/settings"];

/**
 * Nav list. Receives the hrefs the role may see (icons live in nav.ts).
 * `main` = everything except Settings, `bottom` = Settings (pinned above the account card).
 */
export function NavLinks({
  hrefs,
  group = "main",
  onNavigate,
}: {
  hrefs: string[];
  group?: "main" | "bottom";
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const items = NAV_ITEMS.filter((i) => hrefs.includes(i.href) && BOTTOM.includes(i.href) === (group === "bottom"));
  if (items.length === 0) return null;

  return (
    <nav className="flex flex-col gap-0.5" aria-label={group === "bottom" ? "Settings" : "Studio"}>
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === "/app" ? pathname === "/app" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-9 items-center gap-2.5 rounded-lg p-2 text-sm font-medium transition-colors pointer-coarse:min-h-11",
              active
                ? "bg-primary text-primary-foreground shadow-nav-active ring-1 ring-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
