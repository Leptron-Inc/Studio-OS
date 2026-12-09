"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { saveEvent } from "../actions";
import { EMPTY_EVENT, eventSchema, type EventInput } from "../schemas";
import { EventFields } from "./EventFields";

/** Add (eventId null) or edit an event; full-width drawer on phones. */
export function EventSheet({
  open,
  onOpenChange,
  projectId,
  eventId,
  defaults = EMPTY_EVENT,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  eventId: string | null;
  defaults?: EventInput;
}) {
  const router = useRouter();
  const { register, control, handleSubmit, setValue, formState, reset } = useForm<EventInput>({
    resolver: zodResolver(eventSchema),
    values: defaults,
  });
  const name = useWatch({ control, name: "name" });

  async function onSubmit(values: EventInput) {
    const res = await saveEvent(projectId, eventId, values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(eventId ? "Event saved" : "Event added");
    if (!eventId) reset(EMPTY_EVENT);
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="data-[side=right]:w-full gap-0 p-0 data-[side=right]:sm:max-w-lg">
        <SheetHeader className="border-b p-4">
          <SheetTitle>{eventId ? "Edit event" : "Add event"}</SheetTitle>
          <SheetDescription>Your crew sees the date, times, venue and notes.</SheetDescription>
        </SheetHeader>
        <form id="event-form" onSubmit={handleSubmit(onSubmit)} noValidate className="flex-1 overflow-y-auto p-4">
          <EventFields
            idPrefix="ev"
            field={(f) => register(f)}
            setName={(v) => setValue("name", v, { shouldDirty: true, shouldValidate: true })}
            errors={formState.errors}
            name={name}
          />
        </form>
        <SheetFooter className="flex-row justify-end border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="event-form" disabled={formState.isSubmitting}>
            {formState.isSubmitting && <Loader2 className="animate-spin" />}
            {eventId ? "Save event" : "Add event"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
