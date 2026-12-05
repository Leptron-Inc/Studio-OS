"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CatalogRole } from "@/features/settings/packagePricing";
import type { QuoteFormValues } from "../schemas";
import { QuoteCrewLines } from "./QuoteCrewLines";

function Labeled({ label, id, error, className, children }: { label: string; id: string; error?: string; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-xs text-muted-foreground">
        {label}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}

export function QuoteEventRow({
  index,
  count,
  roles,
  onMove,
  onRemove,
}: {
  index: number;
  count: number;
  roles: CatalogRole[];
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const { register, formState } = useFormContext<QuoteFormValues>();
  const err = formState.errors.events?.[index];
  const id = (f: string) => `ev-${index}-${f}`;

  return (
    <div className="flex flex-col gap-3 rounded-xl border p-3 sm:p-4">
      <div className="flex items-center gap-2">
        <Input
          aria-label="Event name"
          placeholder="Event name"
          className="font-medium"
          {...register(`events.${index}.name`)}
          aria-invalid={!!err?.name}
        />
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Move event up" disabled={index === 0} onClick={() => onMove(index - 1)}>
          <ArrowUp />
        </Button>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Move event down" disabled={index === count - 1} onClick={() => onMove(index + 1)}>
          <ArrowDown />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Remove event"
          className="text-muted-foreground hover:text-destructive"
          onClick={onRemove}
        >
          <Trash2 />
        </Button>
      </div>
      {err?.name && <p className="-mt-1 text-xs text-destructive">{err.name.message}</p>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[10rem_7rem_7rem_minmax(0,1fr)]">
        <Labeled label="Date" id={id("date")} error={err?.date?.message} className="col-span-2 sm:col-span-1">
          <Input id={id("date")} type="date" {...register(`events.${index}.date`)} aria-invalid={!!err?.date} />
        </Labeled>
        <Labeled label="Start" id={id("start")} error={err?.start_time?.message}>
          <Input id={id("start")} type="time" {...register(`events.${index}.start_time`)} />
        </Labeled>
        <Labeled label="End" id={id("end")} error={err?.end_time?.message}>
          <Input id={id("end")} type="time" {...register(`events.${index}.end_time`)} />
        </Labeled>
        <Labeled label="City" id={id("city")} error={err?.city?.message} className="col-span-2 sm:col-span-1">
          <Input id={id("city")} {...register(`events.${index}.city`)} />
        </Labeled>
        <Labeled label="Venue" id={id("venue")} error={err?.venue?.message} className="col-span-2 sm:col-span-4">
          <Input id={id("venue")} placeholder="e.g. The Leela Palace" {...register(`events.${index}.venue`)} />
        </Labeled>
      </div>

      <QuoteCrewLines eventIndex={index} roles={roles} />
    </div>
  );
}
