"use client";

import { ChevronDown, Package } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useFormContext } from "react-hook-form";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { packageSummary, type Catalog } from "@/features/settings/packagePricing";
import { formatMoney } from "@/lib/money";
import { applyPackage } from "../fromPackage";
import type { QuoteBuilderData } from "../queries";
import type { QuoteFormValues } from "../schemas";

type Pkg = QuoteBuilderData["packages"][number];

/** Fills events, crew, services, deliverables (and the package price, if fixed). Asks first if the quote has items. */
export function ApplyPackageMenu({ packages, catalog }: { packages: Pkg[]; catalog: Catalog }) {
  const { getValues, setValue } = useFormContext<QuoteFormValues>();
  const [pending, setPending] = useState<Pkg | null>(null);

  function apply(pkg: Pkg) {
    const r = applyPackage(getValues("events"), pkg, catalog, () => crypto.randomUUID());
    const opts = { shouldDirty: true, shouldValidate: false } as const;
    setValue("events", r.events, opts);
    setValue("services", r.services, opts);
    setValue("deliverables", r.deliverables, opts);
    setValue("total_override", r.total_override, opts);
    toast.success(`Applied "${pkg.name}"`);
  }

  function choose(pkg: Pkg) {
    const v = getValues();
    const hasItems = v.services.length > 0 || v.deliverables.length > 0 || v.events.some((e) => e.crew.length > 0);
    if (hasItems) setPending(pkg);
    else apply(pkg);
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button type="button" variant="outline" size="sm" />}>
          <Package /> Apply package <ChevronDown />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72">
          {packages.length === 0 && (
            <p className="px-2 py-1.5 text-sm text-muted-foreground">No packages yet.</p>
          )}
          {packages.map((p) => (
            <DropdownMenuItem key={p.id} onClick={() => choose(p)} className="flex-col items-start gap-0.5">
              <span className="flex w-full items-baseline justify-between gap-2">
                <span className="truncate font-medium">{p.name}</span>
                {p.price !== null && <span className="shrink-0 text-xs tabular-nums">{formatMoney(p.price)}</span>}
              </span>
              <span className="text-xs text-muted-foreground">{packageSummary(p.items)}</span>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem render={<Link href="/app/settings/packages" />}>Manage packages</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title={`Apply "${pending?.name ?? ""}"?`}
        description="This replaces the events, crew, services and deliverables on this quote. Events with the same name keep their date, times and venue."
        confirmLabel="Apply package"
        onConfirm={() => pending && apply(pending)}
      />
    </>
  );
}
