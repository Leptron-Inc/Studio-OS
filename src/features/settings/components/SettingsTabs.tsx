"use client";

import { Boxes, Film, Package, Percent, Store, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { TabNav } from "@/components/app/TabNav";
import { cn } from "@/lib/utils";

const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/app/settings/studio", label: "Studio", icon: Store },
  { href: "/app/settings/services", label: "Services & crew roles", icon: Boxes },
  { href: "/app/settings/deliverables", label: "Deliverables", icon: Film },
  { href: "/app/settings/packages", label: "Packages", icon: Package },
  { href: "/app/settings/payments", label: "Payment split", icon: Percent },
  { href: "/app/settings/team", label: "Team access", icon: Users },
];

/** Phones and tablets: the underlined tab strip. Desktop (lg+): a left nav next to the content. */
export function SettingsTabs() {
  return <TabNav items={TABS.map(({ href, label }) => ({ href, label }))} className="lg:hidden" />;
}

export function SettingsSideNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Settings" className="hidden lg:sticky lg:top-4 lg:flex lg:flex-col lg:gap-1 lg:self-start">
      {TABS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors",
              active ? "bg-card text-foreground" : "text-muted-foreground hover:bg-card hover:text-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
