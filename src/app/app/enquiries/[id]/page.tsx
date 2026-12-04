import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { LeadDetail } from "@/features/leads/components/LeadDetail";
import { getLead } from "@/features/leads/queries";

export const metadata: Metadata = { title: "Enquiry" };

/** Full-page enquiry, for direct links. Same component as the list's drawer. */
export default async function EnquiryPage({ params }: PageProps<"/app/enquiries/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const data = await getLead(id);
  if (!data) notFound();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Link
        href="/app/enquiries"
        className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> All enquiries
      </Link>
      <div className="rounded-xl border bg-card p-4 sm:p-6">
        <LeadDetail data={data} />
      </div>
    </div>
  );
}
