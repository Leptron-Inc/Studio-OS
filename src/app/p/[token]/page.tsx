import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { WhatsAppButton } from "@/components/app/WhatsAppButton";
import { DeliverablesCard } from "@/features/portal/components/DeliverablesCard";
import { PaymentsCard } from "@/features/portal/components/PaymentsCard";
import { PortalHeader } from "@/features/portal/components/PortalHeader";
import { RequestsCard } from "@/features/portal/components/RequestsCard";
import { ScheduleCard } from "@/features/portal/components/ScheduleCard";
import { nextUnpaid } from "@/features/portal/balance";
import { getPortal } from "@/features/portal/queries";
import { upiLink } from "@/lib/upi";
import { portalHelloToStudio, portalPaymentToStudio } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Your wedding page", robots: { index: false, follow: false } };

export default async function PortalPage({ params }: PageProps<"/p/[token]">) {
  const { token } = await params;
  const lookup = await getPortal(token);
  if (lookup.kind === "missing") notFound();
  if (lookup.kind === "limited") {
    return (
      <main className="mx-auto flex min-h-svh w-full max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="font-serif text-2xl font-semibold">Please try again in a few minutes</h1>
        <p className="text-sm text-muted-foreground">This page has been opened a lot in a short time.</p>
      </main>
    );
  }

  const { data } = lookup;
  const { studio, project } = data;
  const next = nextUnpaid(data.payments);
  const upiUrl = next ? upiLink(studio, next.due, `${next.payment.name} ${project.name}`) : null;
  const qrDataUrl = upiUrl ? await QRCode.toDataURL(upiUrl, { margin: 1, width: 400, errorCorrectionLevel: "M" }) : null;
  const wa = studio.whatsapp ? { name: studio.name, whatsapp: studio.whatsapp } : null;
  const paymentWa = wa && next
    ? portalPaymentToStudio(wa, { project: project.name, client_name: data.client_name, instalment: next.payment.name, amount: next.due }, upiUrl !== null)
    : null;
  const helloWa = wa ? portalHelloToStudio(wa, { project: project.name, client_name: data.client_name }) : null;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-6 pb-12 sm:px-6 lg:max-w-5xl">
      <PortalHeader studio={studio} clientName={data.client_name} projectName={project.name} />
      {/* One column on phones (payments, schedule, photos, requests). From lg: two balanced columns, so neither ends in empty canvas. */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start">
        <div className="contents lg:flex lg:flex-col lg:gap-4">
          <PaymentsCard payments={data.payments} studioName={studio.name} upiUrl={upiUrl} upiId={upiUrl ? studio.upi_id : null} qrDataUrl={qrDataUrl} whatsappUrl={paymentWa} />
          <div className="order-last lg:order-none">
            <RequestsCard token={token} studioName={studio.name} requests={data.requests} />
          </div>
        </div>
        <div className="contents lg:flex lg:flex-col lg:gap-4">
          <ScheduleCard events={data.events} />
          <DeliverablesCard deliverables={data.deliverables} />
        </div>
      </div>
      <footer className="flex flex-col items-center gap-3 pt-2 text-center">
        <p className="text-sm text-muted-foreground">Questions? {studio.name} is a message away.</p>
        <WhatsAppButton href={helloWa} variant="outline" disabledReason="The studio hasn't added a WhatsApp number">
          Message {studio.name}
        </WhatsAppButton>
        {studio.email && (
          <a href={`mailto:${studio.email}`} className="min-h-11 content-center text-sm text-muted-foreground underline-offset-4 hover:underline">{studio.email}</a>
        )}
      </footer>
    </main>
  );
}
