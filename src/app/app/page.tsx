import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CalendarRange, FolderKanban, Inbox, Wallet, HandCoins } from "lucide-react";
import { PageHeader } from "@/components/app/PageHeader";
import { EmptyState } from "@/components/app/EmptyState";
import { Button } from "@/components/ui/button";
import { DashTablesRow } from "@/features/dashboard/components/DashTablesRow";
import { DeltaPill } from "@/features/dashboard/components/DeltaPill";
import { EventsHeatmap } from "@/features/dashboard/components/EventsHeatmap";
import { RecentEnquiries } from "@/features/dashboard/components/RecentEnquiries";
import { RevenueBars } from "@/features/dashboard/components/RevenueBars";
import { StatTile } from "@/features/dashboard/components/StatTile";
import { loadDashboard } from "@/features/dashboard/queries";
import { deltaPercent } from "@/features/dashboard/stats";
import { getCurrentStudio } from "@/features/studio/queries";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { studio, role } = await getCurrentStudio();

  // Crew: no money, no studio-wide numbers. Their schedule is the calendar.
  if (role === "crew") {
    return (
      <>
        <PageHeader title="Dashboard" description={`${studio.name} · your schedule`} />
        <EmptyState icon={CalendarDays} title="Your schedule lives on the calendar" description="See the events you are assigned to, with call times and venues.">
          <Button nativeButton={false} render={<Link href="/app/calendar" />}>
            Open my schedule
          </Button>
        </EmptyState>
      </>
    );
  }

  const d = await loadDashboard();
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
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <StatTile icon={Inbox} label="Open enquiries" value={d.openEnquiries} />
          <StatTile icon={FolderKanban} label="Active projects" value={d.activeProjects} />
          <StatTile icon={CalendarRange} label="Events, next 30 days" value={d.upcomingEvents30} />
          <StatTile icon={Wallet} label="Received this month" value={formatMoney(d.receivedThisMonth)} pill={<DeltaPill value={deltaPercent(d.receivedThisMonth, d.receivedPrevMonth)} />} />
          <StatTile icon={HandCoins} label="Outstanding" value={formatMoney(d.outstanding)} />
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <RecentEnquiries leads={d.recentLeads} />
          <RevenueBars months={d.months} thisMonth={d.receivedThisMonth} delta={deltaPercent(d.receivedThisMonth, d.receivedPrevMonth)} />
        </div>
        <EventsHeatmap dates={d.heatDates} today={d.today} />
        <DashTablesRow upcoming={d.upcoming} overdue={d.overdue} />
      </div>
    </>
  );
}
