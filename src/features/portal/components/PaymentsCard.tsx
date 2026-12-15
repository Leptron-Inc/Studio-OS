import { Smartphone } from "lucide-react";
import { CopyButton } from "@/components/app/CopyButton";
import { StatusBadge } from "@/components/app/StatusBadge";
import { WhatsAppButton } from "@/components/app/WhatsAppButton";
import { buttonVariants } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { nextUnpaid, paidPercent, paidSoFar, remainingBalance } from "../balance";
import type { Portal } from "../schemas";
import { CapsuleBar } from "./CapsuleBar";

/**
 * Payments: what is paid, what is left, the next instalment to pay (UPI button on phones, QR on
 * larger screens) and every instalment. Nothing is collected here: the studio marks money received
 * by hand, so the page never says "paid" for something the studio hasn't confirmed.
 */
export function PaymentsCard({
  payments, studioName, upiUrl, upiId, qrDataUrl, whatsappUrl,
}: {
  payments: Portal["payments"];
  studioName: string;
  upiUrl: string | null;
  upiId: string | null;
  qrDataUrl: string | null;
  whatsappUrl: string | null;
}) {
  if (payments.length === 0) return null;
  const next = nextUnpaid(payments);
  const remaining = remainingBalance(payments);
  return (
    <section className="flex flex-col gap-3 break-inside-avoid rounded-card border bg-card p-5 shadow-card" aria-labelledby="payments-h">
      <h2 id="payments-h" className="font-serif text-xl font-semibold">Payments</h2>
      <div className="flex flex-col gap-3 rounded-subcard border bg-gold-tint p-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">Still to pay</p>
            <p className="text-3xl font-medium tabular-nums" data-testid="portal-balance">{formatMoney(remaining)}</p>
          </div>
          <p className="text-right text-sm text-muted-foreground">{formatMoney(paidSoFar(payments))} confirmed</p>
        </div>
        <CapsuleBar percent={paidPercent(payments)} label="Payments confirmed by the studio" />
      </div>

      {next && (
        <div className="flex flex-col gap-3 rounded-subcard border bg-card p-4" data-testid="portal-next-payment">
          <div>
            <p className="text-sm text-muted-foreground">
              Next: {next.payment.name}
              {next.payment.due_date ? ` · due ${formatDate(next.payment.due_date)}` : ""}
              {next.payment.paid_amount > 0 ? " · balance" : ""}
            </p>
            <p className="text-2xl font-medium tabular-nums">{formatMoney(next.due)}</p>
          </div>
          {upiUrl ? (
            <>
              <a href={upiUrl} className={cn(buttonVariants({ size: "lg" }), "h-12 text-base md:hidden")}>
                <Smartphone /> Pay {formatMoney(next.due)} with UPI
              </a>
              {qrDataUrl && (
                <div className="hidden flex-col items-center gap-2 md:flex">
                  {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
                  <img src={qrDataUrl} alt={`UPI QR code to pay ${formatMoney(next.due)} to ${studioName}`} width={200} height={200} className="rounded-lg border bg-white p-2" />
                  <p className="text-sm text-muted-foreground">Scan with any UPI app (GPay, PhonePe, Paytm…)</p>
                </div>
              )}
              {upiId && (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-muted-foreground">UPI ID</span>
                  <span className="font-medium break-all">{upiId}</span>
                  <CopyButton value={upiId} label="Copy" />
                </div>
              )}
              <p className="text-sm text-muted-foreground">
                Pay with any UPI app. {studioName} confirms each payment by hand, so it can take a little while to show here.
              </p>
              <div className="flex flex-col gap-2 border-t pt-3">
                <p className="text-sm text-muted-foreground">Sent the payment? Share the screenshot on WhatsApp.</p>
                <WhatsAppButton href={whatsappUrl} disabledReason="The studio hasn't added a WhatsApp number">
                  Share screenshot with {studioName}
                </WhatsAppButton>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">{studioName} will share the payment details with you.</p>
              <WhatsAppButton href={whatsappUrl} variant="default" disabledReason="The studio hasn't added a WhatsApp number">
                Ask {studioName} how to pay
              </WhatsAppButton>
            </div>
          )}
        </div>
      )}
      {!next && <p className="rounded-subcard bg-status-green px-4 py-3 text-sm text-status-green-fg">All payments are confirmed. Thank you!</p>}

      <ol className="divide-y" aria-label="All instalments">
        {payments.map((p, i) => {
          const left = Math.max(0, p.amount - p.paid_amount);
          return (
            <li key={`${p.name}-${i}`} className="flex items-center gap-3 py-3" data-testid="portal-instalment">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{p.name}</p>
                <p className={cn("text-sm", p.overdue ? "text-status-red-fg" : "text-muted-foreground")}>
                  {p.due_date ? `Due ${formatDate(p.due_date)}` : "No due date"}
                  {p.paid_amount > 0 && p.status !== "paid" ? ` · ${formatMoney(p.paid_amount)} received` : ""}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="text-sm font-medium tabular-nums">{formatMoney(p.status === "paid" ? p.amount : left)}</span>
                <StatusBadge status={p.overdue ? "overdue" : p.status} />
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
