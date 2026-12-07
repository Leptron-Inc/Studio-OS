import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/app/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { RequestsView } from "@/features/requests/components/RequestsView";
import { parseRequestFilters } from "@/features/requests/schemas";
import { getCurrentStudio } from "@/features/studio/queries";

export const metadata: Metadata = { title: "Client requests" };

async function Content({ searchParams }: { searchParams: PageProps<"/app/requests">["searchParams"] }) {
  const [raw, { role }] = await Promise.all([searchParams, getCurrentStudio()]);
  return <RequestsView filters={parseRequestFilters(raw)} basePath="/app/requests" canManage={role !== "crew"} />;
}

export default function RequestsPage({ searchParams }: PageProps<"/app/requests">) {
  return (
    <>
      <PageHeader title="Client requests" description="Changes and extras the couple asked for, from the portal or logged by you." />
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-card" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
