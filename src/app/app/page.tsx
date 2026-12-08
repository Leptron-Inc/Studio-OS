import type { Metadata } from "next";
import Link from "next/link";
import { Inbox } from "lucide-react";
import { PageHeader } from "@/components/app/PageHeader";
import { EmptyState } from "@/components/app/EmptyState";
import { Button } from "@/components/ui/button";
import { CrewDashboard } from "@/features/dashboard/components/CrewDashboard";
import { PostProductionCard, RequestsCard, ThisMonthCard } from "@/features/dashboard/components/CountsCards";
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
            <Button nativeButton={false} render={<Link href="/app/enquiries" />}>Add your first enquiry</Button>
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
          <Button nativeButton={false} render={<Link href="/app/enquiries" />}>
            <Inbox />
            Enquiries
          </Button>
        }
      />
      <div className="flex flex-col gap-3">
        {d.demo.demoProjectId && <DemoBanner projectId={d.demo.demoProjectId} hidden={d.demo.hasRealData} />}
        <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          <EnquiriesCard e={d.enquiries} />
          <WeekEventsCard events={d.week} />
          <PaymentsCard p={d.payments} />
        </div>
        <div className="grid gap-3 lg:grid-cols-3">
          <PostProductionCard post={d.post} />
          <RequestsCard pending={d.requests.pending} />
          <ThisMonthCard m={d.month} />
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <RevenueBars months={d.months} thisMonth={d.month.received} delta={deltaPercent(d.month.received, d.month.receivedPrev)} />
          <EventsHeatmap dates={d.heatDates} today={d.today} />
        </div>
      </div>
    </>
  );
}
