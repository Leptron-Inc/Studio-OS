"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { recordFootage } from "../actions";
import type { FootageSlot } from "../queries";

/** One crew slot: where the cards went, a remark and the recorded tick. Text saves on blur; the tick saves at once. */
export function FootageSlotRow({ slot, showName = true }: { slot: FootageSlot; showName?: boolean }) {
  const router = useRouter();
  const [location, setLocation] = useState(slot.storage_location ?? "");
  const [remark, setRemark] = useState(slot.remark ?? "");
  const [recorded, setRecorded] = useState(slot.recorded);
  const [saved, setSaved] = useState({ location: slot.storage_location ?? "", remark: slot.remark ?? "", recorded: slot.recorded });
  const [pending, start] = useTransition();

  function save(next: { location: string; remark: string; recorded: boolean }) {
    if (next.location === saved.location && next.remark === saved.remark && next.recorded === saved.recorded) return;
    start(async () => {
      const res = await recordFootage({ id: slot.id, storage_location: next.location, remark: next.remark, recorded: next.recorded });
      if (!res.ok) {
        toast.error(res.error);
        setLocation(saved.location);
        setRemark(saved.remark);
        setRecorded(saved.recorded);
        return;
      }
      setSaved(next);
      router.refresh();
    });
  }

  return (
    <li className="subcard flex flex-col gap-2 p-3 sm:grid sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.3fr)_auto] sm:items-center sm:gap-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{slot.label}</p>
        {showName && <p className="truncate text-xs text-muted-foreground">{slot.member_name ?? "Nobody assigned yet"}</p>}
      </div>
      <Input
        value={location}
        onChange={(e) => setLocation(e.target.value)}
        onBlur={() => save({ location: location.trim(), remark: remark.trim(), recorded })}
        placeholder="Storage, e.g. SSD 1"
        aria-label={`Storage location for ${slot.label}`}
        maxLength={120}
        disabled={pending}
      />
      <Input
        value={remark}
        onChange={(e) => setRemark(e.target.value)}
        onBlur={() => save({ location: location.trim(), remark: remark.trim(), recorded })}
        placeholder="Remark, e.g. 2 cards"
        aria-label={`Remark for ${slot.label}`}
        maxLength={500}
        disabled={pending}
      />
      <label className="flex items-center gap-2 text-sm font-medium whitespace-nowrap pointer-coarse:min-h-11">
        <input
          type="checkbox"
          checked={recorded}
          disabled={pending}
          onChange={(e) => {
            setRecorded(e.target.checked);
            save({ location: location.trim(), remark: remark.trim(), recorded: e.target.checked });
          }}
          className="size-4 rounded accent-primary"
        />
        Recorded
      </label>
    </li>
  );
}
