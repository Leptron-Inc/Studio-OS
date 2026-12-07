import { Camera, SearchX } from "lucide-react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { EmptyState } from "@/components/app/EmptyState";
import { Pagination } from "@/components/app/Pagination";
import { todayIST } from "@/lib/dates";
import { AddDeliverableDialog } from "@/features/post-production/components/AddDeliverableDialog";
import { DeliverablesFilters } from "@/features/post-production/components/DeliverablesFilters";
import { DeliverablesTable } from "@/features/post-production/components/DeliverablesTable";
import { MyDeliverables } from "@/features/post-production/components/MyDeliverables";
import { DELIVERABLE_PAGE_SIZE } from "@/features/post-production/constants";
import { listDeliverables, listFilterOptions, listMemberOptions } from "@/features/post-production/queries";
import { parseDeliverableFilters } from "@/features/post-production/schemas";
import { getCurrentStudio } from "@/features/studio/queries";

export default async function DeliverablesPage({ params, searchParams }: PageProps<"/app/projects/[id]/deliverables">) {
  const [{ id }, raw, { role }] = await Promise.all([params, searchParams, getCurrentStudio()]);
  if (!z.uuid().safeParse(id).success) notFound();
  const filters = parseDeliverableFilters(raw);
  const today = todayIST();

  if (role === "crew") {
    const { rows } = await listDeliverables(parseDeliverableFilters({}), { projectId: id });
    return rows.length === 0 ? (
      <EmptyState icon={Camera} title="Nothing assigned to you here" description="Deliverables assigned to you on this project show up here." />
    ) : (
      <MyDeliverables rows={rows} today={today} />
    );
  }

  const [{ rows, total }, members, options] = await Promise.all([listDeliverables(filters, { projectId: id }), listMemberOptions(), listFilterOptions()]);
  const filtered = Object.keys(raw).some((k) => ["q", "status", "assignee", "type", "overdue"].includes(k));
  const flat = Object.fromEntries(Object.entries(raw).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : [])));
  return (
    <>
      <div className="mb-4 flex justify-end">
        <AddDeliverableDialog projectId={id} types={options.types} />
      </div>
      <DeliverablesFilters members={members} projects={[]} types={options.types} projectTab />
      {rows.length === 0 ? (
        filtered ? (
          <EmptyState icon={SearchX} title="No deliverables match" description="Try a different search or clear the filters." />
        ) : (
          <EmptyState icon={Camera} title="No deliverables yet" description="Add what the couple receives, for example the highlight film and the album.">
            <AddDeliverableDialog projectId={id} types={options.types} label="Add the first deliverable" />
          </EmptyState>
        )
      ) : (
        <>
          <DeliverablesTable rows={rows} members={members} today={today} showProject={false} />
          <div className="mt-3">
            <Pagination basePath={`/app/projects/${id}/deliverables`} page={filters.page} total={total} pageSize={DELIVERABLE_PAGE_SIZE} params={flat} />
          </div>
        </>
      )}
    </>
  );
}
