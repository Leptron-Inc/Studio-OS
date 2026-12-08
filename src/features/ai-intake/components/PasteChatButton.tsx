"use client";

import { Loader2, MessageSquareText } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { EMPTY_LEAD, LeadFormSheet } from "@/features/leads/components/LeadFormSheet";
import type { LeadFormInput } from "@/features/leads/schemas";
import { formatPhoneForInput } from "@/lib/phone";
import { readChat } from "../actions";
import { FALLBACK_TOAST, PASTE_MAX } from "../limits";

type Form = { defaults: LeadFormInput; uncertain: string[]; banner: string };

/**
 * "Paste a chat": the pasted text is read on the server and only PRE-FILLS the normal enquiry form.
 * Nothing is saved until the person presses the form's own Add button (createLead).
 */
export function PasteChatButton() {
  const [pasteOpen, setPasteOpen] = useState(false);
  const [text, setText] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [pending, start] = useTransition();

  function read() {
    const chat = text.trim();
    if (!chat) return void toast.error("Paste a chat first");
    start(async () => {
      let res;
      try {
        res = await readChat({ text: chat });
      } catch {
        res = null;
      }
      if (res?.ok) {
        const f = res.data.fields;
        setForm({
          defaults: { ...EMPTY_LEAD, ...f, phone: formatPhoneForInput(f.phone), source: "ai_paste", raw_message: chat },
          uncertain: res.data.uncertain,
          banner: "Read from the pasted chat. Check the highlighted fields. Nothing is saved until you press Add enquiry.",
        });
      } else if (res && !res.ok && res.reason === "invalid") {
        // a plain input problem (empty, too long, not allowed), not a read failure: stay here
        return void toast.error(res.error);
      } else {
        toast.error(FALLBACK_TOAST);
        setForm({
          defaults: { ...EMPTY_LEAD, notes: chat.slice(0, 4000), source: "ai_paste", raw_message: chat },
          uncertain: [],
          banner: "Fill this in by hand. The pasted chat is in Notes.",
        });
      }
      setPasteOpen(false);
      setFormOpen(true);
    });
  }

  return (
    <>
      <Button variant="outline" onClick={() => setPasteOpen(true)}>
        <MessageSquareText /> Paste a chat
      </Button>
      <Dialog open={pasteOpen} onOpenChange={(o) => !pending && setPasteOpen(o)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Paste a chat</DialogTitle>
            <DialogDescription>
              Paste a WhatsApp conversation with a couple. We fill in the enquiry form for you to check. Nothing is saved until you press Add.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            aria-label="Pasted chat"
            rows={10}
            value={text}
            maxLength={PASTE_MAX}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste the conversation here"
          />
          <p className="text-xs text-muted-foreground">
            {text.length.toLocaleString("en-IN")} / {PASTE_MAX.toLocaleString("en-IN")} characters. The text is sent to an AI service to read it.
          </p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPasteOpen(false)} disabled={pending}>Cancel</Button>
            <Button onClick={read} disabled={pending || text.trim() === ""}>
              {pending && <Loader2 className="animate-spin" />} {pending ? "Reading…" : "Read the chat"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <LeadFormSheet
        key={form ? "chat" : "none"}
        open={formOpen}
        onOpenChange={(o) => {
          setFormOpen(o);
          if (!o) setText("");
        }}
        defaults={form?.defaults}
        uncertain={form?.uncertain}
        banner={form?.banner}
      />
    </>
  );
}
