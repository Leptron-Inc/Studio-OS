import { AlertTriangle, CheckCircle2, Info, MessageSquareText } from "lucide-react";
import type { ReactNode } from "react";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { QuoteBuilderData } from "../queries";

type Tone = "amber" | "blue" | "green" | "red";
const TONE: Record<Tone, string> = {
  amber: "bg-status-amber text-status-amber-fg",
  blue: "bg-status-blue text-status-blue-fg",
  green: "bg-status-green text-status-green-fg",
  red: "bg-status-red text-status-red-fg",
};

function Notice({ tone, icon, children }: { tone: Tone; icon: ReactNode; children: ReactNode }) {
  return (
    <div className={cn("flex gap-3 rounded-xl px-4 py-3 text-sm [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0", TONE[tone])}>
      {icon}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Status banners above the builder: accepted, changes requested, expired, sent/viewed, and total-changed-after-view. */
export function QuoteNotices({
  quote,
  liveTotal,
  today,
}: {
  quote: QuoteBuilderData["quote"];
  liveTotal: number | null;
  today: string;
}) {
  if (quote.status === "accepted") {
    return (
      <Notice tone="green" icon={<CheckCircle2 />}>
        <p className="font-medium">
          {quote.acceptedVia === "manual"
            ? `Marked accepted by ${quote.acceptedBy ?? "your team"} on ${formatDateTime(quote.acceptedAt)}.`
            : `Accepted by ${quote.acceptedName ?? "the couple"} on ${formatDateTime(quote.acceptedAt)}.`}
        </p>
        <p className="mt-0.5">The project, events, crew slots, deliverables and payment schedule were created. This quote can no longer be edited.</p>
      </Notice>
    );
  }

  const open = quote.status === "sent" || quote.status === "changes_requested";
  const expired = open && !!quote.validUntil && quote.validUntil < today;
  const totalChanged = !!quote.viewedAt && liveTotal !== null && liveTotal !== quote.savedTotal;

  return (
    <>
      {quote.status === "changes_requested" && quote.changeRequest && (
        <Notice tone="amber" icon={<MessageSquareText />}>
          <p className="font-medium">The couple asked for changes · {formatDateTime(quote.changeRequestedAt)}</p>
          <p className="mt-1 whitespace-pre-line">{quote.changeRequest}</p>
          <p className="mt-2 text-xs">Update the quote, then Send again.</p>
        </Notice>
      )}
      {expired && (
        <Notice tone="red" icon={<AlertTriangle />}>
          This quote expired on {formatDate(quote.validUntil)}, so the couple can&apos;t accept it. Change &ldquo;Valid until&rdquo; and send it again.
        </Notice>
      )}
      {open && !expired && (
        <Notice tone="blue" icon={<Info />}>
          Sent {formatDateTime(quote.sentAt)}
          {quote.viewedAt ? ` · first viewed ${formatDateTime(quote.viewedAt)}` : " · not opened yet"}. You can still edit it: the
          couple&apos;s link shows your changes as soon as you save.
        </Notice>
      )}
      {open && totalChanged && (
        <Notice tone="amber" icon={<AlertTriangle />}>
          The couple has already seen this quote at <strong>{formatMoney(quote.savedTotal)}</strong>. Saving changes the total to{" "}
          <strong>{formatMoney(liveTotal)}</strong>; let them know on WhatsApp. If they try to accept the old price, they&apos;ll be
          asked to review the new one.
        </Notice>
      )}
    </>
  );
}
