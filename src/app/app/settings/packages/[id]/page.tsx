import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { z } from "zod";
import { PackageEditor } from "@/features/settings/components/package/PackageEditor";
import { getPackage, getPackageCatalog } from "@/features/settings/queries";
import type { PackageInput, PackageItems } from "@/features/settings/schemas";
import type { Catalog } from "@/features/settings/packagePricing";

export const metadata: Metadata = { title: "Package" };

/** Drop references to roles/services/deliverables deleted since the package was saved. */
function pruneItems(items: PackageItems, catalog: Catalog): PackageItems {
  const roles = new Set(catalog.roles.map((r) => r.id));
  const services = new Set(catalog.services.map((s) => s.id));
  const types = new Set(catalog.deliverables.map((d) => d.id));
  return {
    events: items.events.map((e) => ({ ...e, crew: e.crew.filter((c) => roles.has(c.crew_role_id)) })),
    services: items.services.filter((s) => services.has(s.service_id)),
    deliverables: items.deliverables.filter((d) => types.has(d.deliverable_type_id)),
  };
}

export default async function PackageEditorPage({ params }: PageProps<"/app/settings/packages/[id]">) {
  const { id } = await params;
  const isNew = id === "new";
  if (!isNew && !z.uuid().safeParse(id).success) notFound();

  const [catalog, pkg] = await Promise.all([getPackageCatalog(), isNew ? null : getPackage(id)]);
  if (!isNew && !pkg) notFound();

  const firstRole = catalog.roles[0]?.id;
  const defaults: PackageInput = pkg
    ? {
        id: pkg.id,
        name: pkg.name,
        description: pkg.description ?? "",
        price: pkg.price === null ? null : Number(pkg.price),
        items: pruneItems(pkg.items, catalog),
      }
    : {
        name: "",
        description: "",
        price: null,
        items: {
          events: ["Haldi", "Wedding", "Reception"].map((name) => ({
            name,
            crew: firstRole ? [{ crew_role_id: firstRole, qty: 1, day: "full" as const }] : [],
          })),
          services: [],
          deliverables: catalog.deliverables.slice(0, 2).map((d) => ({
            deliverable_type_id: d.id,
            spec: d.default_spec ?? "",
          })),
        },
      };

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/app/settings/packages"
        className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> All packages
      </Link>
      <h2 className="text-lg font-semibold">{isNew ? "New package" : pkg?.name}</h2>
      <PackageEditor defaults={defaults} catalog={catalog} />
    </div>
  );
}
