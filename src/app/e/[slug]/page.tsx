import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EnquiryForm } from "@/features/enquiry-form/components/EnquiryForm";
import { StudioHeader } from "@/features/enquiry-form/components/StudioHeader";
import { RateLimitedNotice } from "@/components/app/RateLimitedNotice";
import { getPublicStudio } from "@/features/enquiry-form/queries";

export async function generateMetadata({ params }: PageProps<"/e/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const lookup = await getPublicStudio(slug);
  if (lookup.kind === "limited") return { title: { absolute: "Wedding enquiry" }, robots: { index: false, follow: false } };
  // notFound() in the page adds the noindex tag
  if (lookup.kind === "missing") return { title: "Enquiry form not found" };
  const studio = lookup.studio;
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
  const lookup = await getPublicStudio(slug);
  if (lookup.kind === "missing") notFound();
  if (lookup.kind === "limited") return <RateLimitedNotice />;
  const studio = lookup.studio;

  return (
    <main className="mx-auto w-full max-w-md px-4 py-8 sm:py-12">
      <StudioHeader studio={studio} />
      <div className="mt-6 rounded-card border bg-card p-5 shadow-card sm:p-7">
        <EnquiryForm studio={studio} />
      </div>
    </main>
  );
}
