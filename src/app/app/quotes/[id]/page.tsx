import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { quoteDisplayStatus } from "@/features/quotes/constants";
import { getQuoteBuilder } from "@/features/quotes/queries";
import { QuoteBuilder } from "@/features/quotes/components/QuoteBuilder";
import { QuoteHeader } from "@/features/quotes/components/QuoteHeader";
import { todayIST } from "@/lib/dates";
import { sendQuote } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Quote" };

/** Quote builder. Owner/manager only (crew get a 404 from the proxy and requireRole; RLS hides quotes anyway). */
export default async function QuotePage({ params }: PageProps<"/app/quotes/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const data = await getQuoteBuilder(id);
  if (!data) notFound();

  const today = todayIST();
  const status = quoteDisplayStatus(
    { status: data.quote.status, viewed_at: data.quote.viewedAt, valid_until: data.quote.validUntil },
    today,
  );
  const whatsappUrl =
    data.lead && data.quote.url && data.quote.status !== "draft"
      ? sendQuote({ name: data.lead.name, phone: data.lead.phone }, { name: data.studioName }, data.quote.url)
      : null;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <QuoteHeader title={data.values.title} status={status} lead={data.lead} />
      <QuoteBuilder data={data} today={today} whatsappUrl={whatsappUrl} />
    </div>
  );
}
