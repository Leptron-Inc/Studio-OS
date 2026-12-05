import { NotebookPen } from "lucide-react";
import { notFound } from "next/navigation";
import { ComingSoon } from "@/features/projects/components/ComingSoon";
import { getProject } from "@/features/projects/queries";

export default async function NotesPage({ params }: PageProps<"/app/projects/[id]/notes">) {
  const data = await getProject((await params).id);
  if (!data?.money) notFound(); // notes live with the money (owner/manager only)
  return (
    <ComingSoon
      icon={NotebookPen}
      title="Notes"
      description="Private notes for this wedding, visible to owners and managers only."
    />
  );
}
