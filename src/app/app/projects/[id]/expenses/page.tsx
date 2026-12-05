import { Receipt } from "lucide-react";
import { notFound } from "next/navigation";
import { ComingSoon } from "@/features/projects/components/ComingSoon";
import { getProject } from "@/features/projects/queries";

export default async function ExpensesPage({ params }: PageProps<"/app/projects/[id]/expenses">) {
  const data = await getProject((await params).id);
  if (!data?.money) notFound(); // crew never see money
  return (
    <ComingSoon
      icon={Receipt}
      title="Expenses & payouts"
      description="Travel and other costs for this wedding, crew payouts suggested from assigned slots, and your real profit."
    />
  );
}
