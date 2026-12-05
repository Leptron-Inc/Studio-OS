"use client";

import { ArrowDown, ArrowUp, GripVertical, Trash2 } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Shared drag state for one list: which row is being dragged / hovered. */
export type DragState = {
  from: number | null;
  over: number | null;
  setFrom: (i: number | null) => void;
  setOver: (i: number | null) => void;
};

/**
 * One editable row: drag handle (desktop), the row's inputs, and
 * up/down/delete buttons (work on touch and keyboard too).
 */
export function SortableRow({
  index,
  count,
  drag,
  onMove,
  onRemove,
  removeLabel,
  children,
}: {
  index: number;
  count: number;
  drag: DragState;
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
  removeLabel: string;
  children: ReactNode;
}) {
  const rowRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={rowRef}
      onDragOver={(e) => {
        if (drag.from === null) return;
        e.preventDefault();
        if (drag.over !== index) drag.setOver(index);
      }}
      onDrop={(e) => {
        e.preventDefault();
        if (drag.from !== null && drag.from !== index) onMove(drag.from, index);
        drag.setFrom(null);
        drag.setOver(null);
      }}
      className={cn(
        "flex flex-col gap-2 border-b py-3 transition-colors last:border-b-0 sm:flex-row sm:items-center sm:rounded-lg sm:border-0 sm:p-1",
        drag.from === index && "opacity-50",
        drag.over === index && drag.from !== index && "bg-primary/5 ring-1 ring-primary/30",
      )}
    >
      <button
        type="button"
        draggable
        aria-hidden
        tabIndex={-1}
        title="Drag to reorder"
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = "move";
          if (rowRef.current) e.dataTransfer.setDragImage(rowRef.current, 16, 16);
          drag.setFrom(index);
        }}
        onDragEnd={() => {
          drag.setFrom(null);
          drag.setOver(null);
        }}
        className="hidden cursor-grab self-center p-1 text-muted-foreground hover:text-foreground active:cursor-grabbing sm:block"
      >
        <GripVertical className="size-4" />
      </button>

      <div className="min-w-0 flex-1">{children}</div>

      <div className="-my-1 flex shrink-0 justify-end gap-1 sm:my-0 sm:gap-0.5">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Move up"
          disabled={index === 0}
          onClick={() => onMove(index, index - 1)}
        >
          <ArrowUp />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Move down"
          disabled={index === count - 1}
          onClick={() => onMove(index, index + 1)}
        >
          <ArrowDown />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={removeLabel}
          className="text-muted-foreground hover:text-destructive"
          onClick={onRemove}
        >
          <Trash2 />
        </Button>
      </div>
    </div>
  );
}
