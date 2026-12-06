import { notFound } from "next/navigation";
import { z } from "zod";
import { ExpensesPanel } from "@/features/projects/money/components/ExpensesPanel";
import { getExpensesTab } from "@/features/projects/money/queries";

export default async function ExpensesPage({ params }: PageProps<"/app/projects/[id]/expenses">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const data = await getExpensesTab(id);
  if (!data) notFound(); // crew never see money; unknown or other-studio projects 404
  return <ExpensesPanel data={data} />;
}
