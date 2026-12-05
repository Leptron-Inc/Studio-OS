"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/app/settings/studio", label: "Studio" },
  { href: "/app/settings/services", label: "Services & crew roles" },
  { href: "/app/settings/deliverables", label: "Deliverables" },
  { href: "/app/settings/packages", label: "Packages" },
  { href: "/app/settings/payments", label: "Payment split" },
  { href: "/app/settings/team", label: "Team access" },
];

/** Underlined tabs; scroll sideways on phones, with the right edge faded to show there's more. */
export function SettingsTabs() {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  // On phones the active tab (e.g. Payment split) can start off-screen.
  useEffect(() => {
    navRef.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);
  return (
    <nav
      ref={navRef}
      className="-mx-4 mb-6 overflow-x-auto border-b px-4 [scrollbar-width:none] mask-r-from-85% sm:mx-0 sm:px-0 md:mask-none"
    >
      <ul className="flex min-w-max gap-5">
        {TABS.map((t) => {
          const active = pathname === t.href || pathname.startsWith(`${t.href}/`);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px flex min-h-11 items-center border-b-2 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
                  active
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground",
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
