import type { Metadata } from "next";
import { DeliverableTypesForm } from "@/features/settings/components/DeliverableTypesForm";
import { listDeliverableTypes } from "@/features/settings/queries";

export const metadata: Metadata = { title: "Deliverables" };

export default async function DeliverablesSettingsPage() {
  const types = await listDeliverableTypes();

  return (
    <div className="max-w-4xl">
      <DeliverableTypesForm
        defaults={{
          rows: types.map((t) => ({
            dbId: t.id,
            name: t.name,
            default_spec: t.default_spec ?? "",
            turnaround_days: t.turnaround_days ?? 0,
            price: Number(t.price),
          })),
        }}
      />
    </div>
  );
}
