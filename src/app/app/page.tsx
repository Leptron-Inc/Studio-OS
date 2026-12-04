import type { Metadata } from "next";
import { Inbox } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { PageHeader } from "@/components/app/PageHeader";
import { getCurrentStudio } from "@/features/studio/queries";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { studio, role } = await getCurrentStudio();
  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`${studio.name}${role === "crew" ? " · your schedule" : ""}`}
      />
      <EmptyState
        icon={Inbox}
        title="Nothing here yet"
        description="Enquiries, upcoming events and payments due will show up here."
      />
    </>
  );
}
