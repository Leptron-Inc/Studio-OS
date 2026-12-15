import { CheckCircle2, Heart } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { firstName } from "../format";
import type { PublicQuote } from "../schemas";
import { PayAdvance } from "./PayAdvance";

/**
 * After acceptance (right away, and on every later visit). Says the studio will
 * confirm once they receive the advance; never says "paid". "Your wedding page"
 * links to the client portal, only while the studio has it switched on (the quote
 * RPC returns no portal_token otherwise).
 */
export function BookedView({
  data,
  upiUrl,
  qrDataUrl,
  whatsappUrl,
}: {
  data: PublicQuote;
  upiUrl: string | null;
  qrDataUrl: string | null;
  whatsappUrl: string | null;
}) {
  const { studio, quote, advance } = data;
  const due = advance ? Math.max(0, advance.amount - advance.paid_amount) : 0;
  const settled = !advance || advance.status === "paid" || advance.status === "waived" || due === 0;
  const name = firstName(data.client);
  const portalHref = data.portal_token && /^[0-9a-f]{32}$/.test(data.portal_token) ? `/p/${data.portal_token}` : null;

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-3 text-center">
        <span aria-hidden className="flex size-12 items-center justify-center rounded-full bg-status-green text-status-green-fg">
          <CheckCircle2 className="size-6" />
        </span>
        <h2 className="font-serif text-3xl font-semibold">You&apos;re booked!</h2>
        <p className="max-w-sm text-sm text-muted-foreground">
          {name ? `Thank you, ${name}. ` : ""}
          {quote.accepted_name ? `Accepted by ${quote.accepted_name}` : "Accepted"}
          {quote.accepted_at ? ` on ${formatDateTime(quote.accepted_at)}` : ""}.
        </p>
      </div>

      {advance && !settled && (
        <>
          <PayAdvance
            studioName={studio.name}
            name={advance.paid_amount > 0 ? `${advance.name} · balance` : `Pay the advance${advance.due_date ? ` by ${formatDate(advance.due_date)}` : ""}`}
            amount={due}
            upiUrl={upiUrl}
            upiId={upiUrl ? studio.upi_id : null}
            qrDataUrl={qrDataUrl}
            whatsappUrl={whatsappUrl}
          />
          <p className="text-center text-sm text-muted-foreground">
            {studio.name} will confirm your booking once they receive the advance of {formatMoney(due)}.
          </p>
        </>
      )}
      {portalHref && (
        <div className="flex flex-col items-center gap-2 text-center">
          <a href={portalHref} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 text-base")}>
            <Heart /> Your wedding page
          </a>
          <p className="text-sm text-muted-foreground">Your schedule, payments and photos will all be here. Save this link.</p>
        </div>
      )}
      {advance && settled && (
        <p className="rounded-card border bg-card px-5 py-4 text-center text-sm shadow-card">
          {studio.name} has confirmed your advance. See you at the wedding!
        </p>
      )}
    </section>
  );
}
