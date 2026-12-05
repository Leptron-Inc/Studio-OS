import type { Metadata } from "next";
import { notFound } from "next/navigation";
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

/**
 * Public, no login. Mobile-first: one column, big inputs, works at 375px.
 * The studio is looked up before anything streams (no Suspense or loading.tsx
 * above it), so an unknown slug gets a real 404 status, not a streamed 200.
 */
export default async function EnquiryPage({ params }: PageProps<"/e/[slug]">) {
  const { slug } = await params;
  const studio = await getPublicStudio(slug);
  if (!studio) notFound();

  return (
    <main className="mx-auto w-full max-w-md px-4 py-8 sm:py-14">
      <StudioHeader studio={studio} />
      <div className="mt-8 rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
        <EnquiryForm studio={studio} />
      </div>
    </main>
  );
}
