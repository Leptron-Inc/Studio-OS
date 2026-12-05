import { notFound } from "next/navigation";
import { EventsList } from "@/features/projects/components/EventsList";
import { getProject } from "@/features/projects/queries";

export default async function ProjectEventsPage({ params }: PageProps<"/app/projects/[id]/events">) {
  const data = await getProject((await params).id);
  if (!data) notFound();
  return <EventsList projectId={data.project.id} events={data.project.events ?? []} canEdit={data.money} />;
}
