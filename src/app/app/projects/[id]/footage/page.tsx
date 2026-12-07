import { HardDrive } from "lucide-react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { EmptyState } from "@/components/app/EmptyState";
import { FootageEventCard } from "@/features/footage/components/FootageEventCard";
import { FootageProgress } from "@/features/footage/components/FootageProgress";
import { footageProgress } from "@/features/footage/progress";
import { getProjectFootage } from "@/features/footage/queries";
import { getCurrentStudio } from "@/features/studio/queries";

export default async function FootagePage({ params }: PageProps<"/app/projects/[id]/footage">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [{ role }, events] = await Promise.all([getCurrentStudio(), getProjectFootage(id)]);
  // Crew only receive their own slots; events without any of theirs stay out of their list.
  const shown = role === "crew" ? events.filter((e) => e.slots.length > 0) : events;
  const all = shown.flatMap((e) => e.slots);

  if (shown.length === 0) {
    return (
      <EmptyState
        icon={HardDrive}
        title={role === "crew" ? "No footage slots for you here" : "No events yet"}
        description={role === "crew" ? "Slots you are assigned to on this project show up here." : "Add events and crew on the Events and Crew tabs, then log where the footage went."}
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-card bg-card p-4">
        <p className="mb-2 text-sm font-medium text-muted-foreground">{role === "crew" ? "Your footage on this project" : "Footage on this project"}</p>
        <FootageProgress progress={footageProgress(all)} />
      </div>
      {shown.map((e) => (
        <FootageEventCard key={e.id} event={e} showName={role !== "crew"} />
      ))}
    </div>
  );
}
