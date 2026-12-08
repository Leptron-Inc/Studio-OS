import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { todayIST } from "@/lib/dates";
import { ClientCard } from "@/features/projects/components/ClientCard";
import { OverviewStats } from "@/features/projects/components/OverviewStats";
import { getProject } from "@/features/projects/queries";
import { crewCompleteness, nextEvent, nextPayment } from "@/features/projects/status";
import { PortalCard } from "@/features/portal/components/PortalCard";
import { portalLink } from "@/lib/whatsapp";
import { portalUrl } from "@/lib/urls";

export default async function ProjectOverviewPage({ params }: PageProps<"/app/projects/[id]">) {
  const data = await getProject((await params).id);
  if (!data) notFound();
  const { project, finance, studioName } = data;
  const today = todayIST();
  const events = project.events ?? [];
  const next = nextEvent(events, today);
  const crew = crewCompleteness(events.flatMap((e) => e.event_crew ?? []));

  // Owner/manager only (project_private is closed to crew by RLS; finance is null for crew)
  let portal: { enabled: boolean; url: string | null } | null = null;
  if (finance) {
    const { data: pp } = await (await createClient()).from("project_private").select("portal_token, portal_enabled").eq("project_id", project.id).maybeSingle();
    if (pp) portal = { enabled: pp.portal_enabled, url: portalUrl(pp.portal_token) };
  }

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
      {finance && (
        <div className="flex flex-col gap-4">
          <ClientCard client={finance.client} studioName={studioName} next={next} />
          {portal && (
            <PortalCard
              projectId={project.id}
              enabled={portal.enabled}
              isDemo={project.is_demo}
              url={portal.url}
              whatsappUrl={portal.url && finance.client ? portalLink(finance.client, portal.url) : null}
            />
          )}
        </div>
      )}
    </div>
  );
}
