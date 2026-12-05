"use client";

import { CopyButton } from "@/components/app/CopyButton";
import { WhatsAppButton } from "@/components/app/WhatsAppButton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

/** After Send (or "Share link" later): WhatsApp with the link prefilled, and copy. */
export function SendQuoteDialog({
  open,
  onOpenChange,
  url,
  whatsappUrl,
  justSent,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  url: string;
  whatsappUrl: string | null;
  justSent: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{justSent ? "Quote ready to share" : "Share the quote"}</DialogTitle>
          <DialogDescription>
            {whatsappUrl
              ? "Open WhatsApp with the link already typed in, or copy the link."
              : "This enquiry has no phone number. Copy the link and send it yourself."}
          </DialogDescription>
        </DialogHeader>
        <Input readOnly value={url} aria-label="Quote link" onFocus={(e) => e.currentTarget.select()} className="text-sm" />
        <div className="flex flex-col gap-2 sm:flex-row">
          <WhatsAppButton href={whatsappUrl} variant="default" className="flex-1">
            Send on WhatsApp
          </WhatsAppButton>
          <CopyButton value={url} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
