"use client";

import { CheckCheck, Download, ExternalLink, Loader2, MoreHorizontal, Send, Share2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFormContext } from "react-hook-form";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { formatMoney } from "@/lib/money";
import { markQuoteAccepted, sendQuote } from "../actions";
import type { QuoteBuilderData } from "../queries";
import type { QuoteFormValues } from "../schemas";
import { SendQuoteDialog } from "./SendQuoteDialog";

/** Sticky footer: total, Save draft, Send, and (in the menu) Share link / Open client view / PDF / Mark accepted. */
export function QuoteActionBar({
  quote,
  dirty,
  saving,
  total,
  whatsappUrl,
  leadHasPhone,
}: {
  quote: QuoteBuilderData["quote"];
  dirty: boolean;
  saving: boolean;
  total: number | null;
  whatsappUrl: string | null;
  leadHasPhone: boolean;
}) {
  const router = useRouter();
  const { handleSubmit, reset } = useFormContext<QuoteFormValues>();
  const [working, setWorking] = useState<"send" | "accept" | null>(null);
  const [share, setShare] = useState<{ url: string; whatsappUrl: string | null; justSent: boolean } | null>(null);
  const [confirmAccept, setConfirmAccept] = useState(false);

  const locked = quote.status === "accepted";
  const link = quote.url;
  const wasSent = quote.status !== "draft";
  const busy = saving || working !== null;
  const invalid = () => toast.error("Check the highlighted fields");

  const send = handleSubmit(async (v) => {
    setWorking("send");
    const res = await sendQuote(quote.id, v);
    setWorking(null);
    if (!res.ok) return void toast.error(res.error);
    reset(v);
    toast.success(wasSent ? "Quote updated and sent" : "Quote marked as sent");
    setShare({ url: res.data.quoteUrl, whatsappUrl: res.data.whatsappUrl, justSent: true });
    router.refresh();
  }, invalid);

  const accept = handleSubmit(async (v) => {
    setWorking("accept");
    const res = await markQuoteAccepted(quote.id, v);
    setWorking(null);
    if (!res.ok) return void toast.error(res.error);
    reset(v);
    toast.success("Accepted. The project and payment schedule are created.");
    router.refresh();
  }, invalid);

  if (locked) {
    return (
      <div className="flex flex-wrap justify-end gap-2">
        <a href={`/app/quotes/${quote.id}/pdf`} download className={buttonVariants({ variant: "outline" })}>
          <Download /> Download PDF
        </a>
        {link && (
          <Button type="button" variant="outline" onClick={() => setShare({ url: link, whatsappUrl, justSent: false })}>
            <Share2 /> Share link
          </Button>
        )}
        {share && <SendQuoteDialog open onOpenChange={(o) => !o && setShare(null)} {...share} />}
      </div>
    );
  }

  return (
    <>
      <div className="sticky bottom-0 z-10 -mx-4 flex items-center gap-2 border-t bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <div className="mr-auto min-w-0">
          <p className="text-base font-semibold tabular-nums sm:text-lg">{total === null ? "—" : formatMoney(total)}</p>
          <p className="truncate text-xs text-muted-foreground">{dirty ? "Unsaved changes" : "All changes saved"}</p>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger render={<Button type="button" variant="ghost" size="icon" aria-label="More actions" disabled={busy} />}>
            <MoreHorizontal />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {wasSent && link && (
              <DropdownMenuItem onClick={() => setShare({ url: link, whatsappUrl, justSent: false })}>
                <Share2 /> Share link again
              </DropdownMenuItem>
            )}
            {wasSent && link && (
              <DropdownMenuItem render={<a href={`${link}?preview=1`} target="_blank" rel="noopener noreferrer" />}>
                <ExternalLink /> Open client view
              </DropdownMenuItem>
            )}
            <DropdownMenuItem render={<a href={`/app/quotes/${quote.id}/pdf`} download />}>
              <Download /> Download PDF
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setConfirmAccept(true)}>
              <CheckCheck /> Mark accepted manually
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button type="submit" variant="outline" disabled={busy || !dirty}>
          {saving && <Loader2 className="animate-spin" />}
          Save<span className="hidden sm:inline"> draft</span>
        </Button>
        <Button type="button" disabled={busy} onClick={() => void send()} title={leadHasPhone ? undefined : "No phone number: you'll get a link to copy"}>
          {working === "send" ? <Loader2 className="animate-spin" /> : <Send />}
          {wasSent ? (dirty ? "Save & send" : "Send again") : "Send"}
        </Button>
      </div>

      <ConfirmDialog
        open={confirmAccept}
        onOpenChange={setConfirmAccept}
        title="Mark this quote accepted?"
        description="Use this when the couple confirmed by phone or in person. It saves your changes, records that you accepted it, marks the enquiry won, and creates the project with its events, crew slots, deliverables and payment schedule. The quote can't be edited afterwards."
        confirmLabel="Mark accepted"
        confirmVariant="default"
        onConfirm={() => void accept()}
      />
      {share && <SendQuoteDialog open onOpenChange={(o) => !o && setShare(null)} {...share} />}
    </>
  );
}
