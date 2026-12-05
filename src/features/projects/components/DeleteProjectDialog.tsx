"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Typed-name delete. Archive is the suggested action (nothing is lost).
 * From a quote: the booking is undone, the quote goes back to draft (the couple's
 * link stops working) and the enquiry goes back to Quoted.
 */
export function DeleteProjectDialog({
  open,
  onOpenChange,
  name,
  fromQuote,
  moneyReceived,
  busy,
  onArchive,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  fromQuote: boolean;
  moneyReceived: boolean;
  busy: "archive" | "delete" | null;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const [typed, setTyped] = useState("");
  const matches = typed.trim() === name.trim();

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setTyped("");
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete this project?</DialogTitle>
          <DialogDescription>
            This permanently deletes <span className="font-medium text-foreground">{name}</span> with its events, crew slots, payment
            schedule and deliverables. It can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>

        {fromQuote && (
          <div className="rounded-lg bg-status-amber px-3 py-2.5 text-sm text-status-amber-fg">
            <p className="font-medium">This project came from an accepted quote.</p>
            <ul className="mt-1 list-disc pl-5">
              <li>The booking is undone and the quote goes back to draft.</li>
              <li>The couple&apos;s quote link stops working.</li>
              <li>The enquiry goes back to Quoted.</li>
            </ul>
          </div>
        )}

        {moneyReceived ? (
          <p className="rounded-lg bg-status-red px-3 py-2.5 text-sm text-status-red-fg">
            Money has been received on this project, so it can&apos;t be deleted. Archive it instead: it leaves your active list and
            nothing is lost.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">Done with it, or the wedding was cancelled? Archive it instead: nothing is lost.</p>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="delete-confirm">
                Type <span className="font-semibold">{name}</span> to delete
              </Label>
              <Input id="delete-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} />
            </div>
          </>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          {!moneyReceived && (
            <Button type="button" variant="destructive" disabled={!matches || busy !== null} onClick={onDelete}>
              {busy === "delete" && <Loader2 className="animate-spin" />}
              Delete permanently
            </Button>
          )}
          <Button type="button" disabled={busy !== null} onClick={onArchive} className="sm:ml-auto">
            {busy === "archive" && <Loader2 className="animate-spin" />}
            Archive instead
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
