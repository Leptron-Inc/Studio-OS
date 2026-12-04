import { CheckCircle2, Clock } from "lucide-react";
import { WhatsAppButton } from "@/components/app/WhatsAppButton";
import { enquiryToStudio } from "@/lib/whatsapp";
import type { EnquiryOutcome, PublicStudio } from "../schemas";

/** After submitting. Rate-limited couples still get a way to reach the studio. */
export function EnquiryDone({
  studio,
  outcome,
  name,
  wedding_date,
}: {
  studio: PublicStudio;
  outcome: EnquiryOutcome;
  name: string;
  wedding_date: string;
}) {
  const wa = enquiryToStudio(studio, { name, wedding_date: wedding_date || null });
  const sent = outcome === "sent";

  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center" role="status">
      <div
        className={`flex size-14 items-center justify-center rounded-full ${
          sent ? "bg-status-green text-status-green-fg" : "bg-status-amber text-status-amber-fg"
        }`}
      >
        {sent ? <CheckCircle2 className="size-7" /> : <Clock className="size-7" />}
      </div>
      {sent ? (
        <>
          <h2 className="font-serif text-2xl font-semibold">Thanks, {name.trim().split(/\s+/)[0]}!</h2>
          <p className="max-w-xs text-muted-foreground">{studio.name} will WhatsApp you shortly.</p>
        </>
      ) : (
        <>
          <h2 className="font-serif text-2xl font-semibold">Too many enquiries from this network</h2>
          <p className="max-w-xs text-muted-foreground">
            Please message {studio.name} directly on WhatsApp instead.
          </p>
        </>
      )}
      {wa && (
        <WhatsAppButton href={wa} variant={sent ? "outline" : "default"} size="lg" className="mt-2 h-12 w-full max-w-xs text-base">
          {sent ? `Chat with ${studio.name}` : `WhatsApp ${studio.name}`}
        </WhatsAppButton>
      )}
    </div>
  );
}
