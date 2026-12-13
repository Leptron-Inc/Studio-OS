"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type TabItem = {
  href: string;
  label: string;
  /** Set by the caller when the tab is chosen by a query param (e.g. ?tab=archived). */
  active?: boolean;
  /** Match only this exact path (an index tab like Overview). */
  exact?: boolean;
};

/** Underlined tabs; scroll sideways on phones, right edge faded to show there's more. */
export function TabNav({ items, className }: { items: TabItem[]; className?: string }) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  // On phones the active tab can start off-screen.
  useEffect(() => {
    navRef.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname, items]);

  return (
    <nav
      ref={navRef}
      className={cn(
        "-mx-4 mb-6 overflow-x-auto border-b px-4 [scrollbar-width:none] mask-r-from-85% sm:mx-0 sm:px-0 md:overflow-visible md:mask-none",
        className,
      )}
    >
      <ul className="flex min-w-max gap-5 md:min-w-0 md:flex-wrap">
        {items.map((t) => {
          const active = t.active ?? (pathname === t.href || (!t.exact && pathname.startsWith(`${t.href}/`)));
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px flex min-h-11 items-center border-b-2 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
                  active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
