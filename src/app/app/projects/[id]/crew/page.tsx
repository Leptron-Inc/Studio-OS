import { notFound } from "next/navigation";
import { z } from "zod";
import { CrewBoard } from "@/features/projects/components/crew/CrewBoard";
import { getCrewBoard } from "@/features/projects/crew/queries";

export default async function CrewPage({ params }: PageProps<"/app/projects/[id]/crew">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const board = await getCrewBoard(id);
  if (!board) notFound();
  return <CrewBoard board={board} />;
}
