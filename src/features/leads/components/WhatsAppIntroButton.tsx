"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { WhatsAppButton } from "@/components/app/WhatsAppButton";
import { markIntroSent, undoIntroSent } from "../actions";
import type { LeadStatus } from "../constants";

/**
 * Opens WhatsApp with the intro template. If the lead is new, it also moves it
 * to contacted (logged in lead_events) and offers Undo.
 */
export function WhatsAppIntroButton({ leadId, status, href }: { leadId: string; status: LeadStatus; href: string | null }) {
  const router = useRouter();

  async function onOpen() {
    if (status !== "new") return;
    const res = await markIntroSent({ id: leadId });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    if (!res.data.changed) return;
    router.refresh();
    toast.success("Moved to Contacted", {
      duration: 8000,
      action: {
        label: "Undo",
        onClick: async () => {
          const undo = await undoIntroSent({ id: leadId });
          if (!undo.ok) toast.error(undo.error);
          else {
            toast.success("Moved back to New");
            router.refresh();
          }
        },
      },
    });
  }

  return (
    <WhatsAppButton href={href} variant="default" onClick={() => void onOpen()}>
      WhatsApp intro
    </WhatsAppButton>
  );
}
