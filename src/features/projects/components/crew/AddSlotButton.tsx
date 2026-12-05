"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { CrewRoleOption } from "../../crew/queries";
import { SlotDialog } from "./SlotDialog";

export function AddSlotButton({ eventId, roles }: { eventId: string; roles: CrewRoleOption[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Plus /> Add slot
      </Button>
      <SlotDialog open={open} onOpenChange={setOpen} mode={{ kind: "add", eventId }} roles={roles} />
    </>
  );
}
