import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { paymentPlan } from "@/features/quotes/paymentPlan";
import { BookedView } from "@/features/public-quote/components/BookedView";
import { EventsTimeline } from "@/features/public-quote/components/EventsTimeline";
import { IncludedList } from "@/features/public-quote/components/IncludedList";
import { NotesAndTerms } from "@/features/public-quote/components/NotesAndTerms";
import { PriceCard } from "@/features/public-quote/components/PriceCard";
import { QuoteActions } from "@/features/public-quote/components/QuoteActions";
import { QuoteHero } from "@/features/public-quote/components/QuoteHero";
import { StateNotice } from "@/features/public-quote/components/StateNotice";
import { coupleName } from "@/features/public-quote/format";
import { getPublicQuote } from "@/features/public-quote/queries";
import { canActOnQuote, isQuoteExpired } from "@/features/public-quote/state";
import { RateLimitedNotice } from "@/components/app/RateLimitedNotice";
import { upiLink } from "@/lib/upi";
import { paymentScreenshotToStudio, quoteQuestionToStudio } from "@/lib/whatsapp";

export async function generateMetadata({ params }: PageProps<"/q/[token]">): Promise<Metadata> {
  const { token } = await params;
  const lookup = await getPublicQuote(token);
  // Over a rate limit (e.g. a link-preview fetcher on a shared IP): a generic, unindexed title, never "not found"
  if (lookup.kind === "limited") return { title: { absolute: "Your wedding quote" }, robots: { index: false, follow: false } };
  if (lookup.kind === "missing") return { title: { absolute: "Quote not found" } };
  const data = lookup.data;
  // No couple names or prices in link previews.
  const title = `Your wedding quote from ${data.studio.name}`;
  const description = `${data.studio.name} has prepared a quote for your wedding. View it, accept and book in a few taps.`;
  return {
    title: { absolute: title },
    description,
    openGraph: { title, description, images: data.studio.logo_url ? [{ url: data.studio.logo_url }] : undefined },
  };
}

/**
 * Public quote link. Data only through get_public_quote() via the server-only, rate-limited wrapper.
 * Mobile-first (375px): one column, sticky actions at the bottom.
 */
export default async function PublicQuotePage({ params, searchParams }: PageProps<"/q/[token]">) {
  const { token } = await params;
  // ?preview=1 from the studio's "Open client view": doesn't count as the couple viewing it
  const preview = (await searchParams).preview === "1";
  const lookup = await getPublicQuote(token);
  if (lookup.kind === "missing") notFound();
  if (lookup.kind === "limited") return <RateLimitedNotice />;
  const data = lookup.data;

  const { quote, studio, advance } = data;
  const accepted = quote.status === "accepted";
  const expired = isQuoteExpired(quote);
  const canAccept = !accepted && canActOnQuote(quote);
  const client = coupleName(data.client);

  // After booking: the advance still to pay, as a UPI link (+ QR for desktop)
  const due = advance ? Math.max(0, advance.amount - advance.paid_amount) : 0;
  const upiUrl = accepted && advance && due > 0 ? upiLink(studio, due, `${advance.name} ${quote.title}`) : null;
  const qrDataUrl = upiUrl ? await QRCode.toDataURL(upiUrl, { margin: 1, width: 440, errorCorrectionLevel: "M" }) : null;

  const whatsappUrl = accepted
    ? paymentScreenshotToStudio(studio, { title: quote.title, client_name: client, amount: due }, upiUrl !== null)
    : quoteQuestionToStudio(studio, { title: quote.title, client_name: client }, expired);

  // Advance shown in the accept sheet: the first instalment if it's due on booking
  const first = paymentPlan(quote.total, data.payment_plan, data.events.map((e) => e.date), data.today)[0];
  const advancePreview = first && first.anchor === "on_booking" ? first.amount : null;

  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-8 px-5 pt-6 pb-36 lg:max-w-4xl">
      {preview && (
        <p className="-mb-4 rounded-xl bg-status-blue px-4 py-2 text-center text-xs text-status-blue-fg">
          Studio preview: this is what the couple sees. Opening it here doesn&apos;t mark it viewed.
        </p>
      )}
      <QuoteHero data={data} showValidity={!accepted} />

      {accepted ? (
        <BookedView data={data} upiUrl={upiUrl} qrDataUrl={qrDataUrl} whatsappUrl={whatsappUrl} />
      ) : (
        <StateNotice data={data} whatsappUrl={whatsappUrl} />
      )}

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-6">
        <div className="flex flex-col gap-5">
          <EventsTimeline events={data.events} />
          <IncludedList deliverables={data.deliverables} services={data.services} />
        </div>
        <div className="flex flex-col gap-5 lg:sticky lg:top-6">
          <PriceCard data={data} />
          <NotesAndTerms studioName={studio.name} notes={quote.notes} terms={quote.terms} />
        </div>
      </div>

      {!accepted && !expired && whatsappUrl && (
        <p className="text-center text-sm text-muted-foreground">
          Questions?{" "}
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline">
            Message {studio.name} on WhatsApp
          </a>
        </p>
      )}

      <QuoteActions
        token={token}
        total={quote.total}
        packagePrice={quote.package_price}
        advance={advancePreview}
        studioName={studio.name}
        canAccept={canAccept}
        preview={preview}
        whatsappUrl={whatsappUrl}
      />
    </main>
  );
}
