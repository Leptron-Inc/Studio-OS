import { Pagination } from "@/components/app/Pagination";
import { LEADS_PAGE_SIZE } from "../constants";

export function LeadsPagination({ page, total, params }: { page: number; total: number; params: Record<string, string> }) {
  return <Pagination basePath="/app/enquiries" page={page} total={total} pageSize={LEADS_PAGE_SIZE} params={params} drop={["lead"]} />;
}
