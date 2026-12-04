"use client";

import { Check, ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { changeLeadStatus } from "../actions";
import { LEAD_STATUS_LABELS, LEAD_STATUSES, type LeadStatus } from "../constants";
import { LostReasonDialog } from "./LostReasonDialog";

export function LeadStatusMenu({ leadId, leadName, status }: { leadId: string; leadName: string; status: LeadStatus }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [lostOpen, setLostOpen] = useState(false);

  async function apply(next: LeadStatus, lostReason?: string): Promise<boolean> {
    const res = await changeLeadStatus({ id: leadId, status: next, lost_reason: lostReason });
    if (!res.ok) {
      toast.error(res.error);
      return false;
    }
    toast.success(`Marked ${LEAD_STATUS_LABELS[next].toLowerCase()}`);
    router.refresh();
    return true;
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="sm" disabled={pending} />}>
          Change status <ChevronDown />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          {LEAD_STATUSES.map((s) => (
            <DropdownMenuItem
              key={s}
              disabled={s === status}
              onClick={() => {
                if (s === "lost") setLostOpen(true);
                else startTransition(async () => void (await apply(s)));
              }}
            >
              <span className="flex-1">{LEAD_STATUS_LABELS[s]}</span>
              {s === status && <Check className="size-4" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <LostReasonDialog
        open={lostOpen}
        onOpenChange={setLostOpen}
        leadName={leadName}
        onConfirm={(reason) => apply("lost", reason)}
      />
    </>
  );
}
