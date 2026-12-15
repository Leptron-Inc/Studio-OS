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

/** Phones, tablets and small laptops: the underlined tab strip. Wide desktop (xl+, 1280px): a left nav next to the content. */
export function SettingsTabs() {
  return <TabNav items={TABS.map(({ href, label }) => ({ href, label }))} className="xl:hidden" />;
}

export function SettingsSideNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Settings" className="hidden xl:sticky xl:top-4 xl:flex xl:flex-col xl:gap-1 xl:self-start">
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
