import type { Metadata } from "next";
import { Inbox, SearchX, Upload } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { z } from "zod";
import { CopyButton } from "@/components/app/CopyButton";
import { EmptyState } from "@/components/app/EmptyState";
import { PageHeader } from "@/components/app/PageHeader";
import { SegmentedLinks } from "@/components/app/SegmentedLinks";
import { Skeleton } from "@/components/ui/skeleton";
import { enquiryFormUrl } from "@/lib/slug";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/features/studio/queries";
import { AddLeadButton } from "@/features/leads/components/AddLeadButton";
import { PasteChatButton } from "@/features/ai-intake/components/PasteChatButton";
import { PasteChatComingSoon } from "@/features/ai-intake/components/PasteChatComingSoon";
import { aiIntakeEnabled } from "@/lib/flags";
import { ExportCsvButton } from "@/features/leads/components/ExportCsvButton";
import { LeadDetailSheet } from "@/features/leads/components/LeadDetailSheet";
import { LeadsFilters } from "@/features/leads/components/LeadsFilters";
import { LeadsPagination } from "@/features/leads/components/LeadsPagination";
import { LeadsBoard } from "@/features/leads/components/LeadsBoard";
import { LeadsTable } from "@/features/leads/components/LeadsTable";
import { getLead, hasAnyLeads, listLeads } from "@/features/leads/queries";
import { parseLeadFilters } from "@/features/leads/schemas";

export const metadata: Metadata = { title: "Enquiries" };

type SearchParams = PageProps<"/app/enquiries">["searchParams"];

async function LeadsList({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const filters = parseLeadFilters(raw);
  const { studio } = await requireRole(["owner", "manager"]);
  const { rows, total } = await listLeads(filters);

  if (rows.length === 0) {
    if (await hasAnyLeads()) {
      return <EmptyState icon={SearchX} title="No enquiries match" description="Try a different search or clear the filters." />;
    }
    return (
      <EmptyState
        icon={Inbox}
        title="No enquiries yet"
        description="Add one yourself, or share your enquiry form link and they'll land here."
      >
        <div className="flex flex-wrap justify-center gap-2">
          <AddLeadButton label="Add your first enquiry" />
          <CopyButton value={enquiryFormUrl(studio.slug)} label="Copy form link" />
        </div>
      </EmptyState>
    );
  }

  const flat = Object.fromEntries(
    Object.entries(raw).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : Array.isArray(v) && v[0] ? [[k, v[0]]] : [])),
  );
  const board = flat.view === "board";
  const base = Object.fromEntries(Object.entries(flat).filter(([k]) => k !== "view" && k !== "lead"));
  const hrefFor = (extra: Record<string, string>) => {
    const q = new URLSearchParams({ ...base, ...extra }).toString();
    return q ? `/app/enquiries?${q}` : "/app/enquiries";
  };
  return (
    <>
      <div className="mb-3 flex justify-end">
        <SegmentedLinks
          label="Enquiries view"
          items={[
            { label: "List", href: hrefFor({}), active: !board },
            { label: "Board", href: hrefFor({ view: "board" }), active: board },
          ]}
        />
      </div>
      {board ? <LeadsBoard rows={rows} params={{ ...base, view: "board" }} /> : <LeadsTable rows={rows} />}
      <LeadsPagination page={filters.page} total={total} params={flat} />
    </>
  );
}

/** Drawer for ?lead=<id>. Unknown or other-studio ids just don't open. */
async function LeadDrawer({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const id = typeof raw.lead === "string" ? raw.lead : null;
  if (!id || !z.uuid().safeParse(id).success) return null;
  const data = await getLead(id);
  return data ? <LeadDetailSheet key={id} data={data} /> : null;
}

export default async function EnquiriesPage({ searchParams }: PageProps<"/app/enquiries">) {
  await requireRole(["owner", "manager"]);
  return (
    <>
      <PageHeader
        title="Enquiries"
        className="sm:flex-col sm:items-stretch xl:flex-row xl:items-center"
        description="Every lead, from first message to booked."
        actions={
          <>
            <Button variant="outline" render={<Link href="/app/enquiries/import" />} nativeButton={false}>
              <Upload className="size-4" /> Import CSV
            </Button>
            {aiIntakeEnabled() ? <PasteChatButton /> : <PasteChatComingSoon />}
            <ExportCsvButton />
            <AddLeadButton />
          </>
        }
      />
      <LeadsFilters />
      <Suspense fallback={<ListSkeleton />}>
        <LeadsList searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={null}>
        <LeadDrawer searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full rounded-lg" />
      ))}
    </div>
  );
}
