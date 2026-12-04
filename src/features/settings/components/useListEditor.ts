"use client";

import { useState } from "react";
import type { DragState } from "./SortableRow";

/**
 * Drag state + "confirm before removing a saved row" for a settings list.
 * Rows not saved yet are removed straight away.
 */
export function useListEditor(remove: (index: number) => void) {
  const [from, setFrom] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [pending, setPending] = useState<{ index: number; name: string } | null>(null);

  const drag: DragState = { from, over, setFrom, setOver };

  function requestRemove(index: number, saved: boolean, name: string) {
    if (saved) setPending({ index, name });
    else remove(index);
  }

  const confirm = {
    open: pending !== null,
    name: pending?.name ?? "",
    onOpenChange: (open: boolean) => {
      if (!open) setPending(null);
    },
    onConfirm: () => {
      if (pending) remove(pending.index);
      setPending(null);
    },
  };

  return { drag, requestRemove, confirm };
}
