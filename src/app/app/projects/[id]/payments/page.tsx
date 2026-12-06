import { notFound } from "next/navigation";
import { z } from "zod";
import { PaymentsPanel } from "@/features/projects/money/components/PaymentsPanel";
import { getPaymentsTab } from "@/features/projects/money/queries";

export default async function PaymentsPage({ params }: PageProps<"/app/projects/[id]/payments">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const data = await getPaymentsTab(id);
  if (!data) notFound(); // crew never see money; unknown or other-studio projects 404
  return <PaymentsPanel data={data} />;
}
