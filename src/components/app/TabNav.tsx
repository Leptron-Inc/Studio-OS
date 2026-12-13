"use client";

import { useEffect, useRef, useState } from "react";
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

/** Underlined tabs on one row. If they do not fit they scroll sideways (active tab centred, edges faded); they never wrap. */
export function TabNav({ items, className }: { items: TabItem[]; className?: string }) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  // Fade an edge only while there is more to scroll to on that side.
  const [more, setMore] = useState(false);
  const [less, setLess] = useState(false);
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const update = () => {
      setMore(nav.scrollWidth - nav.scrollLeft - nav.clientWidth > 4);
      setLess(nav.scrollLeft > 4);
    };
    update();
    nav.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(nav);
    return () => {
      nav.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [items]);
  // The active tab can start off-screen: bring it into view (sideways only, the page never jumps).
  useEffect(() => {
    const nav = navRef.current;
    const el = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !el) return;
    const left = el.offsetLeft - nav.clientWidth / 2 + el.offsetWidth / 2;
    nav.scrollTo({ left: Math.max(0, left) });
  }, [pathname, items]);

  return (
    <nav
      ref={navRef}
      className={cn(
        "-mx-4 mb-6 overflow-x-auto border-b px-4 [scrollbar-width:none] sm:mx-0 sm:px-0",
        more && "mask-r-from-85%",
        less && "mask-l-from-85%",
        className,
      )}
    >
      <ul className="flex min-w-max gap-5 md:gap-3 xl:gap-5">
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
