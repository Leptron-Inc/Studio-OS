import type { Metadata } from "next";
import { Inbox } from "lucide-react";
import { PageHeader } from "@/components/app/PageHeader";
import { EmptyState } from "@/components/app/EmptyState";
import { CrewDashboard } from "@/features/dashboard/components/CrewDashboard";
import { PostProductionCard, RequestsCard, ThisMonthCard } from "@/features/dashboard/components/CountsCards";
import { DashboardKpis } from "@/features/dashboard/components/DashboardKpis";
import { StudioPulse } from "@/features/dashboard/components/StudioPulse";
import { distinctCrew, istMinutes } from "@/features/dashboard/pulse";
import { EnquiriesCard } from "@/features/dashboard/components/EnquiriesCard";
import { EventsHeatmap } from "@/features/dashboard/components/EventsHeatmap";
import { PaymentsCard } from "@/features/dashboard/components/PaymentsCard";
import { RevenueBars } from "@/features/dashboard/components/RevenueBars";
import { WeekEventsCard } from "@/features/dashboard/components/WeekEventsCard";
import { loadCrewDashboard } from "@/features/dashboard/crewQueries";
import { loadDashboard } from "@/features/dashboard/queries";
import { deltaPercent } from "@/features/dashboard/stats";
import { DemoBanner } from "@/features/demo/components/DemoBanner";
import { LoadDemoButton } from "@/features/demo/components/LoadDemoButton";
import { getCurrentStudio } from "@/features/studio/queries";
import { LinkButton } from "@/components/app/LinkButton";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { studio, role } = await getCurrentStudio();

  // Crew: their own events and deliverables. No money, no studio-wide numbers.
  if (role === "crew") {
    return (
      <>
        <PageHeader title="Dashboard" description={`${studio.name} · your schedule`} />
        <CrewDashboard data={await loadCrewDashboard()} />
      </>
    );
  }

  const d = await loadDashboard();
  if (d.kind === "empty") {
    return (
      <>
        <PageHeader title="Dashboard" description={studio.name} />
        <EmptyState icon={Inbox} title="Nothing here yet" description="Add your first enquiry, or load a sample wedding to see how a booking runs from enquiry to final payment. You can remove the sample in one click.">
          <div className="flex flex-wrap justify-center gap-2">
            <LinkButton href="/app/enquiries">Add your first enquiry</LinkButton>
            <LoadDemoButton variant="outline" />
          </div>
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={studio.name}
        actions={
          <LinkButton href="/app/enquiries">
            <Inbox />
            Enquiries
          </LinkButton>
        }
      />
      <div className="flex flex-col gap-3">
        {d.demo.demoProjectId && <DemoBanner projectId={d.demo.demoProjectId} hidden={d.demo.hasRealData} />}
        {/* Top: KPIs and the chart on the left, Studio Pulse on the right (xl). Below xl they stack, Pulse beside the chart. */}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="md:col-span-2 xl:col-span-1 xl:col-start-1 xl:row-start-1">
            <DashboardKpis d={d} />
          </div>
          <div className="mx-auto w-full max-w-[26rem] md:max-w-none xl:col-start-2 xl:row-span-2 xl:row-start-1">
            <StudioPulse
              p={{
                variant: "studio",
                today: d.today,
                nowMinutes: istMinutes(),
                events: d.week.map((e) => ({ name: e.name, project: e.project_name, date: e.date, start_time: e.start_time, venue: e.venue })),
                crewToday: distinctCrew(d.week.filter((e) => e.date === d.today)),
                balanceDue: d.month.balanceDue,
                nextDelivery: d.nextDelivery,
              }}
            />
          </div>
          <div className="flex flex-col *:flex-1 xl:col-start-1 xl:row-start-2">
            <RevenueBars months={d.months} thisMonth={d.month.received} delta={deltaPercent(d.month.received, d.month.receivedPrev)} />
          </div>
        </div>
        {/* Below: one clean full-width grid, 3 columns wide, 2 on tablet, 1 on a phone. No empty strips. */}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <PaymentsCard p={d.payments} />
          <WeekEventsCard events={d.week} />
          <EnquiriesCard e={d.enquiries} />
          <PostProductionCard post={d.post} />
          <RequestsCard pending={d.requests.pending} />
          <ThisMonthCard m={d.month} />
        </div>
        <EventsHeatmap dates={d.heatDates} today={d.today} />
      </div>
    </>
  );
}
