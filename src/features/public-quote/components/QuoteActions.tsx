"use client";

import { CheckCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { WhatsAppButton } from "@/components/app/WhatsAppButton";
import { Button } from "@/components/ui/button";
import { acceptQuote, markQuoteViewed, requestQuoteChanges } from "../actions";
import { AcceptSheet } from "./AcceptSheet";
import { ChangesSheet } from "./ChangesSheet";

/**
 * Sticky Accept & book / Request changes bar, their sheets, and the "changes sent"
 * confirmation. Marks the quote viewed once after load (browsers only, not link bots).
 */
export function QuoteActions({
  token,
  total,
  packagePrice,
  advance,
  studioName,
  canAccept,
  preview,
  whatsappUrl,
}: {
  token: string;
  /** The total on screen; accept_quote refuses if the studio changed it since. */
  total: number;
  packagePrice: boolean;
  advance: number | null;
  studioName: string;
  canAccept: boolean;
  /** Studio's own preview: don't mark viewed. */
  preview: boolean;
  whatsappUrl: string | null;
}) {
  const router = useRouter();
  const [sheet, setSheet] = useState<"accept" | "changes" | null>(null);
  const [changesSent, setChangesSent] = useState(false);
  const [pending, start] = useTransition();
  const marked = useRef(false);

  useEffect(() => {
    if (marked.current || !canAccept || preview) return;
    marked.current = true;
    void markQuoteViewed(token);
  }, [token, canAccept, preview]);

  function accept(name: string) {
    start(async () => {
      const res = await acceptQuote({ token, name, expectedTotal: total });
      if (!res.ok) {
        toast.error(res.error, { duration: 8000 });
        if (res.reason) {
          setSheet(null);
          router.refresh();
        }
        return;
      }
      setSheet(null);
      router.refresh(); // the page re-renders as booked
    });
  }

  function sendChanges(message: string) {
    start(async () => {
      const res = await requestQuoteChanges({ token, message });
      if (!res.ok) {
        toast.error(res.error);
        if (res.reason) {
          setSheet(null);
          router.refresh();
        }
        return;
      }
      setSheet(null);
      setChangesSent(true);
      router.refresh();
    });
  }

  if (!canAccept) return null;

  if (changesSent) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/95 px-6 backdrop-blur" role="status">
        <div className="flex max-w-sm flex-col items-center gap-4 text-center">
          <CheckCircle2 className="size-12 text-primary" />
          <h2 className="font-serif text-2xl font-semibold">Request sent</h2>
          <p className="text-sm text-muted-foreground">
            {studioName} has your message and will update the quote. You&apos;ll find the new version at this same link.
          </p>
          <WhatsAppButton href={whatsappUrl} variant="outline">
            Message {studioName}
          </WhatsAppButton>
          <Button variant="ghost" onClick={() => setChangesSent(false)}>
            Back to the quote
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto flex max-w-lg gap-2 px-5 lg:max-w-4xl lg:justify-end">
          <Button variant="outline" size="lg" className="h-12 flex-1 text-base lg:max-w-52" onClick={() => setSheet("changes")}>
            Request changes
          </Button>
          <Button size="lg" className="h-12 flex-[1.4] text-base lg:max-w-60" onClick={() => setSheet("accept")}>
            Accept &amp; book
          </Button>
        </div>
      </div>
      <AcceptSheet
        open={sheet === "accept"}
        onOpenChange={(o) => setSheet(o ? "accept" : null)}
        total={total}
        packagePrice={packagePrice}
        advance={advance}
        pending={pending}
        onAccept={accept}
      />
      <ChangesSheet
        open={sheet === "changes"}
        onOpenChange={(o) => setSheet(o ? "changes" : null)}
        studioName={studioName}
        pending={pending}
        onSubmit={sendChanges}
      />
    </>
  );
}
