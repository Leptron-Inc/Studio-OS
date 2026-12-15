import { Smartphone } from "lucide-react";
import { CopyButton } from "@/components/app/CopyButton";
import { WhatsAppButton } from "@/components/app/WhatsAppButton";
import { buttonVariants } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

/**
 * Pay the advance: UPI button on phones, QR on larger screens, UPI ID to copy.
 * Without a UPI ID + payee name, the studio shares details on WhatsApp instead.
 * Never claims anything is paid: the studio confirms when they receive it.
 */
export function PayAdvance({
  studioName,
  name,
  amount,
  upiUrl,
  upiId,
  qrDataUrl,
  whatsappUrl,
}: {
  studioName: string;
  name: string;
  amount: number;
  upiUrl: string | null;
  upiId: string | null;
  qrDataUrl: string | null;
  whatsappUrl: string | null;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-card border bg-card p-5 shadow-card" aria-labelledby="pay-heading">
      <div className="text-center">
        <h2 id="pay-heading" className="text-sm font-medium text-muted-foreground">
          {name}
        </h2>
        <p className="font-serif text-4xl font-semibold tabular-nums">{formatMoney(amount)}</p>
      </div>

      {upiUrl ? (
        <>
          <a href={upiUrl} className={cn(buttonVariants({ size: "lg" }), "h-12 text-base md:hidden")}>
            <Smartphone /> Pay {formatMoney(amount)} with UPI
          </a>
          {qrDataUrl && (
            <div className="hidden flex-col items-center gap-2 md:flex">
              {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
              <img src={qrDataUrl} alt={`UPI QR code to pay ${formatMoney(amount)} to ${studioName}`} width={220} height={220} className="rounded-lg border p-2" />
              <p className="text-sm text-muted-foreground">Scan with any UPI app (GPay, PhonePe, Paytm…)</p>
            </div>
          )}
          {upiId && (
            <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
              <span className="text-muted-foreground">UPI ID</span>
              <span className="font-medium break-all">{upiId}</span>
              <CopyButton value={upiId} label="Copy" />
            </div>
          )}
          <div className="flex flex-col items-center gap-2 border-t pt-4 text-center">
            <p className="text-sm text-muted-foreground">Sent the payment? Share the screenshot on WhatsApp.</p>
            <WhatsAppButton href={whatsappUrl} disabledReason="The studio hasn't added a WhatsApp number">
              Share screenshot with {studioName}
            </WhatsAppButton>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-muted-foreground">
            {studioName} will share the payment details with you on WhatsApp.
          </p>
          <WhatsAppButton href={whatsappUrl} variant="default" disabledReason="The studio hasn't added a WhatsApp number">
            Ask {studioName} how to pay
          </WhatsAppButton>
          {!whatsappUrl && <p className="text-xs text-muted-foreground">{studioName} will contact you with the details.</p>}
        </div>
      )}
    </section>
  );
}
