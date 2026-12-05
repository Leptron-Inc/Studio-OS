"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { EventSheet } from "./EventSheet";

export function AddEventButton({ projectId, label = "Add event" }: { projectId: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <Plus /> {label}
      </Button>
      <EventSheet open={open} onOpenChange={setOpen} projectId={projectId} eventId={null} />
    </>
  );
}
