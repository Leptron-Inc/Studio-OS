import type { Metadata } from "next";
import { CrewRolesForm } from "@/features/settings/components/CrewRolesForm";
import { ServicesForm } from "@/features/settings/components/ServicesForm";
import { listCrewRoles, listServices } from "@/features/settings/queries";
import { SERVICE_INPUT_TYPES } from "@/features/settings/schemas";

export const metadata: Metadata = { title: "Services & crew roles" };

type InputType = (typeof SERVICE_INPUT_TYPES)[number];
const asInputType = (v: string): InputType =>
  (SERVICE_INPUT_TYPES as readonly string[]).includes(v) ? (v as InputType) : "checkbox";

export default async function ServicesSettingsPage() {
  const [roles, services] = await Promise.all([listCrewRoles(), listServices()]);

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <CrewRolesForm
        defaults={{
          rows: roles.map((r) => ({
            dbId: r.id,
            name: r.name,
            full_day_rate: r.full_day_rate,
            half_day_rate: r.half_day_rate,
            rate_missing: r.rate_missing,
          })),
        }}
      />
      <ServicesForm
        defaults={{
          rows: services.map((s) => ({
            dbId: s.id,
            name: s.name,
            input_type: asInputType(s.input_type),
            price: Number(s.price),
          })),
        }}
      />
    </div>
  );
}
