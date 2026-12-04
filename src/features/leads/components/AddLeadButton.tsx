"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LeadFormSheet } from "./LeadFormSheet";

export function AddLeadButton({ label = "Add enquiry" }: { label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus /> {label}
      </Button>
      <LeadFormSheet open={open} onOpenChange={setOpen} />
    </>
  );
}
