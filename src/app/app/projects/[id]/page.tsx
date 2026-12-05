import { notFound } from "next/navigation";
import { todayIST } from "@/lib/dates";
import { ClientCard } from "@/features/projects/components/ClientCard";
import { OverviewStats } from "@/features/projects/components/OverviewStats";
import { getProject } from "@/features/projects/queries";
import { crewCompleteness, nextEvent, nextPayment } from "@/features/projects/status";

// The client portal link (PRD §5) is added on Day 11, when /p exists.
export default async function ProjectOverviewPage({ params }: PageProps<"/app/projects/[id]">) {
  const data = await getProject((await params).id);
  if (!data) notFound();
  const { project, finance, studioName } = data;
  const today = todayIST();
  const events = project.events ?? [];
  const next = nextEvent(events, today);
  const crew = crewCompleteness(events.flatMap((e) => e.event_crew ?? []));

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <OverviewStats
        projectId={project.id}
        status={project.status}
        next={next}
        crew={crew}
        eventCount={events.length}
        money={finance ? { total: finance.total, nextPayment: nextPayment(finance.payments, today), hasSchedule: finance.payments.length > 0 } : null}
      />
      {finance && <ClientCard client={finance.client} studioName={studioName} next={next} />}
    </div>
  );
}
