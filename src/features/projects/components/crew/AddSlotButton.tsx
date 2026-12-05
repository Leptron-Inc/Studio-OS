"use client";

import { Loader2, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { CrewRoleOption } from "../../crew/queries";
import { useCrewTransition } from "../../crew/useCrewTransition";
import { SlotDialog } from "./SlotDialog";

export function AddSlotButton({ eventId, roles }: { eventId: string; roles: CrewRoleOption[] }) {
  const [open, setOpen] = useState(false);
  const { pending, refresh } = useCrewTransition();
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)} disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Plus />} {pending ? "Updating…" : "Add slot"}
      </Button>
      <SlotDialog open={open} onOpenChange={setOpen} mode={{ kind: "add", eventId }} roles={roles} onSaved={refresh} />
    </>
  );
}
