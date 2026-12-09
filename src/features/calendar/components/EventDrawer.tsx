"use client";

import { AlertTriangle, Clock, ExternalLink, Loader2, MapPin } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { OptionSelect, type Option } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { assignCrew } from "@/features/projects/crew/actions";
import { UNASSIGNED } from "@/features/projects/crew/constants";
import { resolveAssignChoice, resolveAssignOutcome } from "../assignChoice";
import { useCrewTransition } from "@/features/projects/crew/useCrewTransition";
import { eventDate, timeRange } from "@/features/public-quote/format";
import { sortForAssignment } from "@/features/team/sort";
import { CHIP_CLASS, CHIP_LABEL } from "../chips";
import type { CalendarEvent, CalendarMember, CalendarSlot } from "../queries";
import { cn } from "@/lib/utils";

/**
 * Event details with inline crew assignment. No money anywhere: no slot rates, payments or
 * project amounts (the calendar's queries never read them). Assigning goes through the same
 * server action as the Crew tab, so the clash check and its confirm step apply here too.
 */
export function EventDrawer({ event, members, onClose }: { event: CalendarEvent | null; members: CalendarMember[]; onClose: () => void }) {
  return (
    <Sheet open={event !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="data-[side=right]:w-full gap-0 p-0 data-[side=right]:sm:max-w-md">
        {event && <DrawerBody event={event} members={members} />}
      </SheetContent>
    </Sheet>
  );
}

function DrawerBody({ event, members }: { event: CalendarEvent; members: CalendarMember[] }) {
  const when = timeRange(event.start_time, event.end_time);
  const where = [event.venue, event.city].filter(Boolean).join(", ");
  const names = Object.fromEntries(members.map((m) => [m.id, m.name]));
  return (
    <>
      <SheetHeader className="border-b p-4">
        <p className="text-xs font-semibold tracking-wide text-primary uppercase">{eventDate(event.date)}</p>
        <SheetTitle className="break-words">{event.name}</SheetTitle>
        <SheetDescription>{event.project.name}</SheetDescription>
        <div className="mt-1 flex flex-col gap-1 text-sm text-muted-foreground">
          {when && (
            <span className="flex items-center gap-1.5">
              <Clock className="size-4" /> {when}
            </span>
          )}
          {where && (
            <span className="flex min-w-0 items-center gap-1.5">
              <MapPin className="size-4 shrink-0" /> <span className="truncate">{where}</span>
            </span>
          )}
        </div>
        <span className={cn("mt-2 inline-flex w-fit items-center rounded-pill border px-2.5 py-0.5 text-xs font-medium", CHIP_CLASS[event.state])}>
          {CHIP_LABEL[event.state]} · {event.total === 0 ? "no slots" : `${event.assigned}/${event.total}`}
        </span>
      </SheetHeader>

      <div className="flex-1 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {event.clash && (
          <p role="alert" className="mb-3 flex items-start gap-2 rounded-lg bg-status-red px-3 py-2 text-sm text-status-red-fg">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            Someone on this event is booked on another event at the same time. The Crew tab shows who and where.
          </p>
        )}
        {event.slots.length === 0 ? (
          <p className="text-sm text-muted-foreground">No crew slots yet. Add the roles you need on the project&apos;s Crew tab.</p>
        ) : (
          <ul className="flex flex-col divide-y" aria-label="Crew slots">
            {event.slots.map((s) => (
              <SlotRow key={s.id} slot={s} members={members} names={names} />
            ))}
          </ul>
        )}
        <Button className="mt-4" variant="outline" nativeButton={false} render={<Link href={`/app/projects/${event.project.id}/crew`} />}>
          <ExternalLink />
          Open project crew
        </Button>
      </div>
    </>
  );
}

function SlotRow({ slot, members, names }: { slot: CalendarSlot; members: CalendarMember[]; names: Record<string, string> }) {
  const { pending, run } = useCrewTransition();
  const [confirm, setConfirm] = useState<{ memberId: string; message: string } | null>(null);

  const pool = members.filter((m) => m.active || m.id === slot.team_member_id);
  const options: Option[] = [
    { value: UNASSIGNED, label: "Unassigned" },
    ...sortForAssignment(pool, slot.crew_role_id).map((m) => ({
      value: m.id,
      label: [m.name, m.member_type === "freelancer" && "freelancer", !m.active && "inactive"].filter(Boolean).join(" · "),
    })),
  ];

  /** The server decides: a clash comes back as `clash: true` with the message, and nothing is written until confirmed. */
  function assign(memberId: string | null, confirmClash: boolean) {
    run(async () => {
      const out = resolveAssignOutcome(await assignCrew({ slotId: slot.id, memberId, confirmClash }), memberId, names);
      if (out.kind === "confirm") return void setConfirm({ memberId: out.memberId, message: out.message });
      if (out.kind === "error") return void toast.error(out.message);
      toast.success(out.message);
    });
  }

  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{slot.slot_label}</span>
        <span className="shrink-0 rounded-pill bg-status-grey px-2 py-0.5 text-xs font-medium text-status-grey-fg">
          {slot.day_type === "half" ? "Half day" : "Full day"}
        </span>
        {pending && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Saving" />}
      </div>
      <OptionSelect
        value={slot.team_member_id ?? UNASSIGNED}
        alignItemWithTrigger={false}
        onChange={(v) => {
          const choice = resolveAssignChoice(v, slot.team_member_id, members.map((m) => m.id));
          if (choice.kind === "clear") assign(null, false);
          else if (choice.kind === "assign") assign(choice.memberId, false);
        }}
        options={options}
        disabled={pending}
      />
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Double-booking warning"
        description={confirm ? `${confirm.message} Assign anyway?` : undefined}
        confirmLabel="Assign anyway"
        confirmVariant="default"
        onConfirm={() => confirm && assign(confirm.memberId, true)}
      />
    </li>
  );
}
