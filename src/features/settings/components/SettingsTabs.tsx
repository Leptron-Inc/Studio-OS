"use client";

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

/** Underlined tabs; scroll sideways on phones. */
export function SettingsTabs() {
  const pathname = usePathname();
  return (
    <nav className="-mx-4 mb-6 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-5">
        {TABS.map((t) => {
          const active = pathname === t.href || pathname.startsWith(`${t.href}/`);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px block border-b-2 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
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
