import type { Metadata } from "next";
import { formatPhoneForInput } from "@/lib/phone";
import { EnquiryLinkCard } from "@/features/settings/components/EnquiryLinkCard";
import { StudioDetailsForm } from "@/features/settings/components/StudioDetailsForm";
import { StudioLogoField } from "@/features/settings/components/StudioLogoField";
import { getSettingsStudio } from "@/features/settings/queries";

export const metadata: Metadata = { title: "Studio settings" };

export default async function StudioSettingsPage() {
  const studio = await getSettingsStudio();

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <EnquiryLinkCard slug={studio.slug} />
      <StudioDetailsForm
        logoSlot={<StudioLogoField studioId={studio.id} logoUrl={studio.logo_url} />}
        defaults={{
          name: studio.name,
          whatsapp: formatPhoneForInput(studio.whatsapp),
          email: studio.email ?? "",
          address: studio.address ?? "",
          city: studio.city ?? "",
          gstin: studio.gstin ?? "",
          upi_id: studio.upi_id ?? "",
          upi_payee_name: studio.upi_payee_name ?? "",
          default_terms: studio.default_terms ?? "",
        }}
      />
    </div>
  );
}
