"use client";

import { FileText, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createQuoteFromLead } from "@/features/quotes/actions";

/**
 * Creates a draft quote for this enquiry and opens the builder. Disabled while it
 * works (the ref also blocks a second click before React re-renders); the server
 * reopens an existing empty draft instead of making another.
 */
export function CreateQuoteButton({ leadId, variant = "default" }: { leadId: string; variant?: "default" | "outline" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const inFlight = useRef(false);

  function onClick() {
    if (inFlight.current) return;
    inFlight.current = true;
    start(async () => {
      const res = await createQuoteFromLead({ leadId });
      if (!res.ok) {
        inFlight.current = false;
        toast.error(res.error);
        return;
      }
      if (res.data.reused) toast.info("Opened the draft quote you already started");
      // Stays disabled while navigating away.
      router.push(`/app/quotes/${res.data.id}`);
    });
  }

  return (
    <Button variant={variant} disabled={pending} aria-busy={pending || undefined} onClick={onClick}>
      {pending ? <Loader2 className="animate-spin" /> : <FileText />}
      Create quote
    </Button>
  );
}
