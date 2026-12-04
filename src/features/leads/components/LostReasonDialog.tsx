"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { LOST_REASON_CHIPS } from "../constants";

/** Marking a lead lost always asks why. Save stays disabled until there's a reason. */
export function LostReasonDialog({
  open,
  onOpenChange,
  leadName,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leadName: string;
  onConfirm: (reason: string) => Promise<boolean>;
}) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const trimmed = reason.trim();

  async function save() {
    if (!trimmed) return;
    setSaving(true);
    const ok = await onConfirm(trimmed);
    setSaving(false);
    if (ok) {
      setReason("");
      onOpenChange(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setReason("");
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Why was {leadName} lost?</DialogTitle>
          <DialogDescription>A reason is required. It helps you spot patterns later.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          {LOST_REASON_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              aria-pressed={trimmed === chip}
              onClick={() => setReason(chip)}
              className={cn(
                "rounded-full border px-3 py-1 text-sm transition-colors",
                trimmed === chip ? "border-primary bg-primary/10 font-medium text-primary" : "hover:bg-muted",
              )}
            >
              {chip}
            </button>
          ))}
        </div>
        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={300}
          rows={3}
          placeholder="Or write the reason"
          aria-label="Reason"
        />
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={() => void save()} disabled={!trimmed || saving}>
            {saving && <Loader2 className="animate-spin" />}
            Mark lost
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
