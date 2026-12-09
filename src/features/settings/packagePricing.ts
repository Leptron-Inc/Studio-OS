import type { PackageItems } from "./schemas";

export type CatalogRole = { id: string; name: string; full_day_rate: number; half_day_rate: number; rate_missing?: boolean };
export type CatalogService = { id: string; name: string; input_type: string; price: number };
export type CatalogDeliverable = { id: string; name: string; default_spec: string | null; price: number };

export type Catalog = {
  roles: CatalogRole[];
  services: CatalogService[];
  deliverables: CatalogDeliverable[];
};

const n = (v: number) => (Number.isFinite(v) ? v : 0);

/** Sum of the studio's rates for everything in the package (whole rupees). */
export function calculatePackagePrice(items: PackageItems, catalog: Catalog): number {
  const roles = new Map(catalog.roles.map((r) => [r.id, r]));
  const services = new Map(catalog.services.map((s) => [s.id, s]));
  const deliverables = new Map(catalog.deliverables.map((d) => [d.id, d]));

  let total = 0;
  for (const e of items.events) {
    for (const c of e.crew) {
      const role = roles.get(c.crew_role_id);
      if (role) total += n(c.qty) * (c.day === "half" ? role.half_day_rate : role.full_day_rate);
    }
  }
  for (const s of items.services) total += n(s.qty) * (services.get(s.service_id)?.price ?? 0);
  for (const d of items.deliverables) total += deliverables.get(d.deliverable_type_id)?.price ?? 0;
  return Math.round(total);
}

/** "3 events · 9 crew · 2 services · 3 deliverables" */
export function packageSummary(items: PackageItems): string {
  const crew = items.events.reduce((s, e) => s + e.crew.reduce((t, c) => t + n(c.qty), 0), 0);
  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
  return [
    plural(items.events.length, "event"),
    `${crew} crew`,
    plural(items.services.length, "service"),
    plural(items.deliverables.length, "deliverable"),
  ].join(" · ");
}
