import type { Metadata } from "next";
import { Camera, HardDrive, SearchX } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/app/EmptyState";
import { PageHeader } from "@/components/app/PageHeader";
import { Pagination } from "@/components/app/Pagination";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { todayIST } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { MyFootage } from "@/features/footage/components/MyFootage";
import { listOpenFootage } from "@/features/footage/queries";
import { DeliverablesFilters } from "@/features/post-production/components/DeliverablesFilters";
import { DeliverablesTable } from "@/features/post-production/components/DeliverablesTable";
import { MyDeliverables } from "@/features/post-production/components/MyDeliverables";
import { StatTiles } from "@/features/post-production/components/StatTiles";
import { DELIVERABLE_PAGE_SIZE } from "@/features/post-production/constants";
import { getDeliverableStats, listDeliverables, listFilterOptions, listMemberOptions } from "@/features/post-production/queries";
import { parseDeliverableFilters } from "@/features/post-production/schemas";
import { getCurrentStudio } from "@/features/studio/queries";

export const metadata: Metadata = { title: "Post-production" };

type SearchParams = PageProps<"/app/post-production">["searchParams"];

async function ManagerView({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const filters = parseDeliverableFilters(raw);
  const [stats, list, members, options] = await Promise.all([getDeliverableStats(filters.scope), listDeliverables(filters), listMemberOptions(), listFilterOptions()]);
  const filtered = ["q", "status", "assignee", "project", "type", "overdue"].some((k) => k in raw);
  const flat = Object.fromEntries(Object.entries(raw).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : [])));
  return (
    <>
      <StatTiles stats={stats} />
      <DeliverablesFilters members={members} projects={options.projects} types={options.types} />
      {list.rows.length === 0 ? (
        filtered || stats.total > 0 ? (
          <EmptyState icon={SearchX} title="No deliverables match" description="Try a different filter, or include completed projects." />
        ) : (
          <EmptyState icon={Camera} title="No deliverables yet" description="Deliverables appear when a quote is accepted, or add them from a project's Deliverables tab.">
            <Link href="/app/projects" className={cn(buttonVariants())}>
              Go to projects
            </Link>
          </EmptyState>
        )
      ) : (
        <>
          <DeliverablesTable rows={list.rows} members={members} today={todayIST()} showProject />
          <div className="mt-3">
            <Pagination basePath="/app/post-production" page={filters.page} total={list.total} pageSize={DELIVERABLE_PAGE_SIZE} params={flat} />
          </div>
        </>
      )}
    </>
  );
}

async function CrewView() {
  const [{ rows }, open] = await Promise.all([listDeliverables(parseDeliverableFilters({ scope: "all" })), listOpenFootage()]);
  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="my-deliverables">
        <h2 id="my-deliverables" className="mb-3 text-lg font-medium">
          My deliverables
        </h2>
        {rows.length === 0 ? (
          <EmptyState icon={Camera} title="Nothing assigned to you" description="Deliverables the studio assigns to you show up here." />
        ) : (
          <MyDeliverables rows={rows} today={todayIST()} />
        )}
      </section>
      <section aria-labelledby="my-footage">
        <h2 id="my-footage" className="mb-3 text-lg font-medium">
          My footage
        </h2>
        {open.length === 0 ? (
          <EmptyState icon={HardDrive} title="All your footage is logged" description="Slots you still need to mark as recorded show up here." />
        ) : (
          <MyFootage slots={open} />
        )}
      </section>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: SearchParams }) {
  const { role } = await getCurrentStudio();
  return role === "crew" ? <CrewView /> : <ManagerView searchParams={searchParams} />;
}

export default function PostProductionPage({ searchParams }: PageProps<"/app/post-production">) {
  return (
    <>
      <PageHeader title="Post-production" description="Every deliverable across your projects: who is editing it, where it stands, and when it's due." />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
