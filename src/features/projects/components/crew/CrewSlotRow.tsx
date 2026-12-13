"use client";

import { Loader2, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { OptionSelect, type Option } from "@/components/app/OptionSelect";
import { WhatsAppButton } from "@/components/app/WhatsAppButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/money";
import { assignCrew, removeSlot, setCallTime } from "../../crew/actions";
import { clashMessage, type ConflictsByMember } from "../../crew/clash";
import { UNASSIGNED } from "../../crew/constants";
import type { CrewSlot } from "../../crew/queries";
import { useCrewTransition } from "../../crew/useCrewTransition";
import { ClashWarning } from "./ClashWarning";
import { SlotDialog } from "./SlotDialog";

/**
 * One crew slot: who is assigned (dropdown, in-house first then freelancers by priority),
 * call time, the call sheet on WhatsApp, and a red warning if they're already booked that day.
 */
export function CrewSlotRow({
  slot,
  options,
  names,
  conflicts,
}: {
  slot: CrewSlot;
  options: Option[];
  names: Record<string, string>;
  conflicts: ConflictsByMember;
}) {
  const { pending, run, refresh } = useCrewTransition();
  const [confirm, setConfirm] = useState<{ memberId: string; message: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);

  const assignedClashes = slot.team_member_id ? (conflicts[slot.team_member_id] ?? []) : [];

  function assign(memberId: string | null, confirmClash: boolean) {
    run(async () => {
      const res = await assignCrew({ slotId: slot.id, memberId, confirmClash });
      if (!res.ok) {
        if ("clash" in res && res.clash && memberId) return void setConfirm({ memberId, message: res.error });
        return void toast.error(res.error);
      }
      toast.success(memberId ? `${names[memberId] ?? "Crew"} assigned` : "Slot cleared");
    });
  }

  function onPick(value: string) {
    if (value === UNASSIGNED) return assign(null, false);
    if (value === slot.team_member_id) return;
    const c = conflicts[value];
    // Known clash: ask first. Otherwise assign, and the server re-checks in case things changed.
    if (c && c.length > 0) return setConfirm({ memberId: value, message: clashMessage(names[value] ?? "This person", c) });
    assign(value, false);
  }

  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 text-sm font-medium break-words">{slot.slot_label}</span>
        <span className="shrink-0 rounded-pill bg-status-grey px-2 py-0.5 text-xs font-medium text-status-grey-fg">
          {slot.day_type === "half" ? "Half day" : "Full day"}
        </span>
        {slot.rate !== null && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{formatMoney(slot.rate)}</span>}
        <Button type="button" variant="ghost" size="icon-sm" aria-label={`Edit ${slot.slot_label}`} onClick={() => setEditing(true)}>
          <Pencil />
        </Button>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${slot.slot_label}`} className="text-muted-foreground hover:text-destructive" onClick={() => setRemoving(true)}>
          <Trash2 />
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-48 flex-1">
          <OptionSelect
            value={slot.team_member_id ?? UNASSIGNED}
            onChange={onPick}
            options={options}
            invalid={assignedClashes.length > 0}
            disabled={pending}
          />
        </div>
        <Input
          key={slot.call_time ?? "none"}
          type="time"
          aria-label={`Call time for ${slot.slot_label}`}
          defaultValue={slot.call_time?.slice(0, 5) ?? ""}
          className="w-32"
          disabled={pending}
          onBlur={(e) => {
            const time = e.target.value;
            if (time === (slot.call_time?.slice(0, 5) ?? "")) return;
            run(async () => {
              const res = await setCallTime({ slotId: slot.id, time });
              if (!res.ok) return void toast.error(res.error);
              toast.success("Call time saved");
            });
          }}
        />
        {slot.team_member_id && (
          <WhatsAppButton href={slot.callSheetHref} size="sm" disabledReason="Add a phone number for this person in Team">
            Call sheet
          </WhatsAppButton>
        )}
        {pending && (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
            <Loader2 className="size-4 animate-spin" /> Saving…
          </span>
        )}
      </div>

      {slot.team_member_id && assignedClashes.length > 0 && (
        <ClashWarning name={names[slot.team_member_id] ?? "This person"} conflicts={assignedClashes} />
      )}

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Double-booking warning"
        description={confirm ? `${confirm.message} Assign anyway?` : undefined}
        confirmLabel="Assign anyway"
        confirmVariant="default"
        onConfirm={() => confirm && assign(confirm.memberId, true)}
      />
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title={`Remove ${slot.slot_label}?`}
        description={slot.team_member_id ? "This slot is assigned. Removing it also removes the assignment." : "This removes the slot from the event."}
        confirmLabel="Remove slot"
        onConfirm={() =>
          run(async () => {
            const res = await removeSlot(slot.id);
            if (!res.ok) return void toast.error(res.error);
            toast.success("Slot removed");
          })
        }
      />
      <SlotDialog
        open={editing}
        onOpenChange={setEditing}
        mode={{ kind: "edit", slotId: slot.id, label: slot.slot_label, day_type: slot.day_type, rate: slot.rate }}
        roles={[]}
        onSaved={refresh}
      />
    </li>
  );
}
