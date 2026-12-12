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
  counts,
}: {
  hrefs: string[];
  group?: "main" | "bottom";
  onNavigate?: () => void;
  /** Real counts only (e.g. pending client requests), keyed by href. Shown as a pill when above 0. */
  counts?: Record<string, number>;
}) {
  const pathname = usePathname();
  const items = NAV_ITEMS.filter((i) => hrefs.includes(i.href) && BOTTOM.includes(i.href) === (group === "bottom"));
  if (items.length === 0) return null;

  const sections = [...new Set(items.map((i) => i.section))];
  const showHeadings = group === "main" && sections.length > 1;

  return (
    <nav className="flex flex-col gap-0.5" aria-label={group === "bottom" ? "Settings" : "Studio"}>
      {sections.map((section) => (
        <div key={section} className="flex flex-col gap-0.5 pb-2 last:pb-0">
          {showHeadings && <p className="px-2.5 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">{section}</p>}
          {items.filter((i) => i.section === section).map(({ href, label, icon: Icon }) => {
            const active = href === "/app" ? pathname === "/app" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center gap-2.5 rounded-full px-3 text-sm font-medium transition-colors pointer-coarse:min-h-11",
                  active
                    ? "bg-primary text-primary-foreground shadow-nav-active"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4" />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {(counts?.[href] ?? 0) > 0 && (
                  <span
                    aria-label={`${counts?.[href]} pending`}
                    className={cn(
                      "rounded-pill px-1.5 text-xs leading-5 font-semibold tabular-nums",
                      active ? "bg-white/25 text-primary-foreground" : "bg-status-red text-status-red-fg",
                    )}
                  >
                    {(counts?.[href] ?? 0) > 99 ? "99+" : counts?.[href]}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
