import type { Metadata } from "next";
import Link from "next/link";
import { Package, Plus } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";
import { calculatePackagePrice, packageSummary } from "@/features/settings/packagePricing";
import { getPackageCatalog, listPackages } from "@/features/settings/queries";

export const metadata: Metadata = { title: "Packages" };

export default async function PackagesSettingsPage() {
  const [packages, catalog] = await Promise.all([listPackages(), getPackageCatalog()]);

  if (packages.length === 0) {
    return (
      <EmptyState
        icon={Package}
        title="No packages yet"
        description="Save your usual bundles (events, crew, deliverables, price) and start any quote from one in a tap."
      >
        <Link href="/app/settings/packages/new" className={buttonVariants()}>
          <Plus /> Create a package
        </Link>
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">Start a quote from any of these in the quote builder.</p>
        <Link href="/app/settings/packages/new" className={buttonVariants()}>
          <Plus /> New package
        </Link>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {packages.map((p) => {
          const calculated = calculatePackagePrice(p.items, catalog);
          const price = p.price ?? calculated;
          return (
            <li key={p.id}>
              <Link
                href={`/app/settings/packages/${p.id}`}
                className="flex h-full flex-col gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-primary/[0.02]"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-medium">{p.name}</h3>
                  <span className="shrink-0 text-base font-semibold tabular-nums">{formatMoney(price)}</span>
                </div>
                {p.description && (
                  <p className="line-clamp-2 text-sm text-muted-foreground">{p.description}</p>
                )}
                {p.items.events.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {p.items.events.map((e, i) => (
                      <Badge key={i} variant="outline">
                        {e.name}
                      </Badge>
                    ))}
                  </div>
                )}
                <p className="mt-auto text-xs text-muted-foreground">{packageSummary(p.items)}</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
