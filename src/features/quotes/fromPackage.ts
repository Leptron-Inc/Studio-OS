/**
 * Apply a package to a quote: events + crew priced from crew_roles, services and
 * deliverables priced from Settings, and the package's fixed price (if any) as the
 * override. Existing events with the same name keep their key, date, times and venue
 * (e.g. the Wedding event started from the lead's date).
 * Type-only imports, so `node --test` runs it as is.
 */
import type { Catalog } from "../settings/packagePricing";
import type { PackageItems } from "../settings/schemas";
import type { DeliverableLineValues, QuoteEventValues, ServiceLineValues } from "./schemas";

export type AppliedPackage = {
  events: QuoteEventValues[];
  services: ServiceLineValues[];
  deliverables: DeliverableLineValues[];
  total_override: number | null;
};

const rupee = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);
const norm = (s: string) => s.trim().toLowerCase();

export function emptyEvent(name: string, key: string): QuoteEventValues {
  return { key, name, date: "", start_time: "", end_time: "", venue: "", city: "", crew: [] };
}

export function applyPackage(
  current: QuoteEventValues[],
  pkg: { items: PackageItems; price: number | null },
  catalog: Catalog,
  newKey: () => string,
): AppliedPackage {
  const roles = new Map(catalog.roles.map((r) => [r.id, r]));
  const services = new Map(catalog.services.map((s) => [s.id, s]));
  const deliverables = new Map(catalog.deliverables.map((d) => [d.id, d]));
  const unused = [...current];

  const events = pkg.items.events.map((pe) => {
    const i = unused.findIndex((e) => norm(e.name) === norm(pe.name));
    const base = i >= 0 ? unused.splice(i, 1)[0] : emptyEvent(pe.name, newKey());
    return {
      ...base,
      name: pe.name,
      crew: pe.crew.flatMap((c) => {
        const role = roles.get(c.crew_role_id);
        if (!role) return [];
        return [{
          role_id: role.id,
          description: role.name,
          qty: c.qty,
          day: c.day,
          unit_price: rupee(c.day === "half" ? role.half_day_rate : role.full_day_rate),
        }];
      }),
    };
  });

  return {
    events,
    services: pkg.items.services.flatMap((s) => {
      const svc = services.get(s.service_id);
      return svc ? [{ service_id: svc.id, description: svc.name, qty: s.qty, unit_price: rupee(svc.price) }] : [];
    }),
    deliverables: pkg.items.deliverables.flatMap((d) => {
      const dt = deliverables.get(d.deliverable_type_id);
      return dt
        ? [{ deliverable_type_id: dt.id, description: dt.name, spec: d.spec || dt.default_spec || "", unit_price: rupee(dt.price) }]
        : [];
    }),
    total_override: pkg.price && pkg.price > 0 ? rupee(pkg.price) : null,
  };
}
