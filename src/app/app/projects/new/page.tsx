import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/app/PageHeader";
import { requireRole } from "@/features/studio/queries";
import { NewProjectForm } from "@/features/projects/components/NewProjectForm";
import { listClients } from "@/features/projects/queries";

export const metadata: Metadata = { title: "New project" };

export default async function NewProjectPage() {
  await requireRole(["owner", "manager"]);
  const clients = await listClients();
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Link href="/app/projects" className="-ml-1 mb-3 inline-flex min-h-9 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> Projects
      </Link>
      <PageHeader title="New project" description="For a booking that didn't go through a quote." />
      <NewProjectForm clients={clients} />
    </div>
  );
}
