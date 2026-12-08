import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/app/PageHeader";
import { requireRole } from "@/features/studio/queries";
import { ImportWizard } from "@/features/leads-import/components/ImportWizard";
import { RecentImports } from "@/features/leads-import/components/RecentImports";
import { listImportBatches } from "@/features/leads-import/queries";

export const metadata: Metadata = { title: "Import enquiries" };

export default async function ImportPage() {
  await requireRole(["owner", "manager"]);
  const batches = await listImportBatches();
  return (
    <>
      <Link href="/app/enquiries" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Enquiries
      </Link>
      <PageHeader title="Import enquiries" description="Bring in leads from a spreadsheet. You check everything before anything is saved." />
      <div className="flex flex-col gap-8">
        <ImportWizard />
        <RecentImports batches={batches} />
      </div>
    </>
  );
}
