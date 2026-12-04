import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { EnquiryForm } from "@/features/enquiry-form/components/EnquiryForm";
import { StudioHeader } from "@/features/enquiry-form/components/StudioHeader";
import { getPublicStudio } from "@/features/enquiry-form/queries";

export async function generateMetadata({ params }: PageProps<"/e/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const studio = await getPublicStudio(slug);
  // notFound() in the page adds the noindex tag
  if (!studio) return { title: "Enquiry form not found" };
  const title = `${studio.name}: wedding enquiry`;
  const description = `Tell ${studio.name} about your wedding. They'll reply on WhatsApp.`;
  return {
    title: { absolute: title },
    description,
    openGraph: { title, description, images: studio.logo_url ? [{ url: studio.logo_url }] : undefined },
  };
}

async function EnquiryContent({ params }: { params: PageProps<"/e/[slug]">["params"] }) {
  const { slug } = await params;
  const studio = await getPublicStudio(slug);
  if (!studio) notFound();

  return (
    <>
      <StudioHeader studio={studio} />
      <div className="mt-8 rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
        <EnquiryForm studio={studio} />
      </div>
    </>
  );
}

/** Public, no login. Mobile-first: one column, big inputs, works at 375px. */
export default function EnquiryPage({ params }: PageProps<"/e/[slug]">) {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-8 sm:py-14">
      <Suspense fallback={<EnquirySkeleton />}>
        <EnquiryContent params={params} />
      </Suspense>
    </main>
  );
}

function EnquirySkeleton() {
  return (
    <div className="flex flex-col items-center gap-4">
      <Skeleton className="size-16 rounded-xl" />
      <Skeleton className="h-7 w-48" />
      <Skeleton className="mt-6 h-96 w-full rounded-2xl" />
    </div>
  );
}
