import { Clock, MessageSquareText } from "lucide-react";
import { WhatsAppButton } from "@/components/app/WhatsAppButton";
import { formatDate, formatDateTime } from "@/lib/dates";
import type { PublicQuote } from "../schemas";
import { isQuoteExpired } from "../state";

/** Changes requested (still acceptable) or expired (not acceptable). */
export function StateNotice({ data, whatsappUrl }: { data: PublicQuote; whatsappUrl: string | null }) {
  const { quote, studio } = data;

  if (isQuoteExpired(quote)) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-card border bg-card px-5 py-5 text-center shadow-card">
        <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-status-red text-status-red-fg">
          <Clock className="size-4" />
        </span>
        <div>
          <p className="font-medium">This quote expired on {formatDate(quote.valid_until)}</p>
          <p className="mt-1 text-sm text-muted-foreground">Message {studio.name} and they&apos;ll send you an updated quote.</p>
        </div>
        <WhatsAppButton href={whatsappUrl} variant="default" disabledReason="The studio hasn't added a WhatsApp number">
          Message {studio.name}
        </WhatsAppButton>
      </div>
    );
  }

  if (quote.status === "changes_requested" && quote.change_request) {
    return (
      <div className="flex gap-3 rounded-card border bg-card px-5 py-4 shadow-card">
        <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-status-amber text-status-amber-fg">
          <MessageSquareText className="size-4" />
        </span>
        <div className="min-w-0 text-sm">
          <p className="font-medium">You asked for changes · {formatDateTime(quote.change_requested_at)}</p>
          <p className="mt-1 whitespace-pre-line">&ldquo;{quote.change_request}&rdquo;</p>
          <p className="mt-2 text-xs text-muted-foreground">
            {studio.name} will update this quote and let you know. You can still accept it as it is.
          </p>
        </div>
      </div>
    );
  }

  return null;
}
