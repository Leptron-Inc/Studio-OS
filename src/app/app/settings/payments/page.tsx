import type { Metadata } from "next";
import { PaymentSplitForm } from "@/features/settings/components/PaymentSplitForm";
import { listPaymentSplit } from "@/features/settings/queries";

export const metadata: Metadata = { title: "Payment split" };

export default async function PaymentSplitSettingsPage() {
  const rows = await listPaymentSplit();

  return (
    <div className="max-w-4xl">
      <PaymentSplitForm
        defaults={{
          rows: rows.map((r) => ({
            name: r.name,
            percent: Number(r.percent),
            anchor: r.anchor,
            offset_days: r.offset_days,
          })),
        }}
      />
    </div>
  );
}
