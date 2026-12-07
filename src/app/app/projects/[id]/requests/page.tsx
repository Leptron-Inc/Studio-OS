import { z } from "zod";
import { notFound } from "next/navigation";
import { RequestsView } from "@/features/requests/components/RequestsView";
import { parseRequestFilters } from "@/features/requests/schemas";
import { getCurrentStudio } from "@/features/studio/queries";

export default async function ProjectRequestsPage({ params, searchParams }: PageProps<"/app/projects/[id]/requests">) {
  const [{ id }, raw, { role }] = await Promise.all([params, searchParams, getCurrentStudio()]);
  if (!z.uuid().safeParse(id).success) notFound();
  return <RequestsView filters={parseRequestFilters(raw)} basePath={`/app/projects/${id}/requests`} canManage={role !== "crew"} projectId={id} />;
}
