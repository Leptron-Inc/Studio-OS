import type { Metadata } from "next";
import { FolderKanban, Plus, SearchX } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/app/EmptyState";
import { PageHeader } from "@/components/app/PageHeader";
import { Pagination } from "@/components/app/Pagination";
import { TabNav } from "@/components/app/TabNav";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentStudio } from "@/features/studio/queries";
import { ProjectsFilters } from "@/features/projects/components/ProjectsFilters";
import { ProjectsListSkeleton } from "@/features/projects/components/ProjectsListSkeleton";
import { ProjectsTable } from "@/features/projects/components/ProjectsTable";
import { PROJECT_TABS, PROJECTS_PAGE_SIZE, TAB_LABELS } from "@/features/projects/constants";
import { hasAnyProjects, listProjects } from "@/features/projects/queries";
import { parseProjectFilters, type ProjectFilters } from "@/features/projects/schemas";

export const metadata: Metadata = { title: "Projects" };

const NewProjectLink = ({ label = "New project" }: { label?: string }) => (
  <Link href="/app/projects/new" className={buttonVariants()}>
    <Plus /> {label}
  </Link>
);

async function ProjectsList({ filters, canManage }: { filters: ProjectFilters; canManage: boolean }) {
  const { rows, page, total, money } = await listProjects(filters);

  if (rows.length === 0) {
    if (filters.q) {
      return <EmptyState icon={SearchX} title="No projects match" description="Try a different name, phone number or city." />;
    }
    if (!(await hasAnyProjects())) {
      return (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description={
            canManage
              ? "Projects appear here when a couple accepts a quote. You can also add one yourself."
              : "Weddings you're working on will show up here."
          }
        >
          {canManage && <NewProjectLink label="Add your first project" />}
        </EmptyState>
      );
    }
    return (
      <EmptyState
        icon={FolderKanban}
        title={`No ${TAB_LABELS[filters.tab].toLowerCase()} projects`}
        description={filters.tab === "active" ? "Every project is completed or archived." : "Nothing here yet."}
      />
    );
  }

  const params: Record<string, string> = {};
  if (filters.tab !== "active") params.tab = filters.tab;
  if (filters.q) params.q = filters.q;
  if (filters.sort !== "added") params.sort = filters.sort;
  return (
    <>
      <ProjectsTable rows={rows} money={money} />
      <Pagination basePath="/app/projects" page={page} total={total} pageSize={PROJECTS_PAGE_SIZE} params={params} />
    </>
  );
}

export default async function ProjectsPage({ searchParams }: PageProps<"/app/projects">) {
  const { role } = await getCurrentStudio();
  const canManage = role === "owner" || role === "manager";
  const filters = parseProjectFilters(await searchParams);

  const tabHref = (tab: string) => {
    const next = new URLSearchParams();
    if (tab !== "active") next.set("tab", tab);
    if (filters.q) next.set("q", filters.q);
    if (filters.sort !== "added") next.set("sort", filters.sort);
    const qs = next.toString();
    return qs ? `/app/projects?${qs}` : "/app/projects";
  };

  return (
    <>
      <PageHeader title="Projects" description="Every booked wedding, from first event to final delivery." actions={canManage ? <NewProjectLink /> : null} />
      <TabNav items={PROJECT_TABS.map((t) => ({ href: tabHref(t), label: TAB_LABELS[t], active: t === filters.tab }))} className="mb-4" />
      <ProjectsFilters />
      <Suspense key={JSON.stringify(filters)} fallback={<ProjectsListSkeleton />}>
        <ProjectsList filters={filters} canManage={canManage} />
      </Suspense>
    </>
  );
}
