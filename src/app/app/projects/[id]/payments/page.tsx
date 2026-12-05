import { Wallet } from "lucide-react";
import { notFound } from "next/navigation";
import { ComingSoon } from "@/features/projects/components/ComingSoon";
import { getProject } from "@/features/projects/queries";

export default async function PaymentsPage({ params }: PageProps<"/app/projects/[id]/payments">) {
  const data = await getProject((await params).id);
  if (!data?.money) notFound(); // crew never see money
  return (
    <ComingSoon
      icon={Wallet}
      title="Payments"
      description="The payment schedule: mark money received (part payments too), overdue rows in red, and WhatsApp reminders with your UPI link."
    />
  );
}
