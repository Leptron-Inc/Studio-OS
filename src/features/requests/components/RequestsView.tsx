import { Inbox, SearchX } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { Pagination } from "@/components/app/Pagination";
import { SegmentedLinks } from "@/components/app/SegmentedLinks";
import { listMemberOptions } from "@/features/post-production/queries";
import { REQUEST_PAGE_SIZE } from "../constants";
import { countRequestsByTab, listProjectOptions, listRequests } from "../queries";
import type { RequestFilters } from "../schemas";
import { LogRequestDialog } from "./LogRequestDialog";
import { RequestsList } from "./RequestsList";

/** Pending / Done tabs + the list. Used by /app/requests (all projects) and by a project's Requests tab. */
export async function RequestsView({ filters, basePath, canManage, projectId }: { filters: RequestFilters; basePath: string; canManage: boolean; projectId?: string }) {
  const [{ rows, total }, counts, people, projects] = await Promise.all([
    listRequests(filters, { projectId }),
    countRequestsByTab({ projectId }),
    listMemberOptions(),
    canManage && !projectId ? listProjectOptions() : Promise.resolve([]),
  ]);
  const tabHref = (tab: string) => (tab === "pending" ? basePath : `${basePath}?tab=${tab}`);
  const dialog = canManage ? <LogRequestDialog projects={projects} people={people} projectId={projectId} /> : null;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SegmentedLinks
          label="Request status"
          items={[
            { label: `Pending (${counts.pending})`, href: tabHref("pending"), active: filters.tab === "pending" },
            { label: `Done (${counts.done})`, href: tabHref("done"), active: filters.tab === "done" },
          ]}
        />
        {dialog}
      </div>
      {rows.length === 0 ? (
        <EmptyState
          icon={filters.tab === "pending" && counts.done > 0 ? SearchX : Inbox}
          title={filters.tab === "pending" ? "Nothing pending" : "Nothing done yet"}
          description={
            filters.tab === "pending"
              ? canManage
                ? "New requests from the client portal and ones you log will show up here."
                : "Requests assigned to you will show up here."
              : "Requests you mark done move here."
          }
        >
          {filters.tab === "pending" ? dialog : null}
        </EmptyState>
      ) : (
        <>
          <RequestsList rows={rows} people={people} canManage={canManage} showProject={!projectId} tab={filters.tab} />
          <div className="mt-3">
            <Pagination basePath={basePath} page={filters.page} total={total} pageSize={REQUEST_PAGE_SIZE} params={filters.tab === "done" ? { tab: "done" } : {}} />
          </div>
        </>
      )}
    </>
  );
}
