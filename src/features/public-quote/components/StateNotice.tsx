import { Clock, MessageSquareText } from "lucide-react";
import { WhatsAppButton } from "@/components/app/WhatsAppButton";
import { formatDate, formatDateTime } from "@/lib/dates";
import type { PublicQuote } from "../schemas";

/** Changes requested (still acceptable) or expired (not acceptable). */
export function StateNotice({ data, whatsappUrl }: { data: PublicQuote; whatsappUrl: string | null }) {
  const { quote, studio } = data;

  if (quote.expired) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-status-red px-5 py-5 text-center text-status-red-fg">
        <Clock className="size-5" />
        <div>
          <p className="font-medium">This quote expired on {formatDate(quote.valid_until)}</p>
          <p className="mt-1 text-sm">Message {studio.name} and they&apos;ll send you an updated quote.</p>
        </div>
        <WhatsAppButton href={whatsappUrl} variant="default" disabledReason="The studio hasn't added a WhatsApp number">
          Message {studio.name}
        </WhatsAppButton>
      </div>
    );
  }

  if (quote.status === "changes_requested" && quote.change_request) {
    return (
      <div className="flex gap-3 rounded-2xl bg-status-amber px-5 py-4 text-status-amber-fg">
        <MessageSquareText className="mt-0.5 size-4 shrink-0" />
        <div className="min-w-0 text-sm">
          <p className="font-medium">You asked for changes · {formatDateTime(quote.change_requested_at)}</p>
          <p className="mt-1 whitespace-pre-line">&ldquo;{quote.change_request}&rdquo;</p>
          <p className="mt-2 text-xs">
            {studio.name} will update this quote and let you know. You can still accept it as it is.
          </p>
        </div>
      </div>
    );
  }

  return null;
}
