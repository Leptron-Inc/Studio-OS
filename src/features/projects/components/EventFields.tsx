"use client";

import type { FieldErrors, UseFormRegisterReturn } from "react-hook-form";
import { FormField } from "@/components/app/FormField";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { EVENT_NAME_CHIPS } from "@/features/quotes/constants";
import { cn } from "@/lib/utils";
import type { EventInput } from "../schemas";

/** Name (with quick chips), date, times, venue, city and notes. Shared by the event sheet and New project. */
export function EventFields({
  idPrefix,
  field,
  setName,
  errors,
  name,
  withNotes = true,
}: {
  idPrefix: string;
  /** register() for one event field, e.g. (f) => register(`events.${i}.${f}`) */
  field: (f: keyof EventInput) => UseFormRegisterReturn;
  setName: (name: string) => void;
  errors?: FieldErrors<EventInput>;
  name: string;
  withNotes?: boolean;
}) {
  const id = (f: string) => `${idPrefix}-${f}`;
  return (
    <div className="flex flex-col gap-4">
      <FormField label="Event" htmlFor={id("name")} required error={errors?.name?.message}>
        <Input id={id("name")} placeholder="e.g. Sangeet" {...field("name")} aria-invalid={!!errors?.name} />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick event names">
          {EVENT_NAME_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => setName(chip)}
              className={cn(
                "min-h-8 rounded-full border px-3 text-xs font-medium transition-colors pointer-coarse:min-h-11",
                name === chip ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {chip}
            </button>
          ))}
        </div>
      </FormField>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <FormField label="Date" htmlFor={id("date")} error={errors?.date?.message} className="col-span-2 sm:col-span-1">
          <Input id={id("date")} type="date" {...field("date")} />
        </FormField>
        <FormField label="Starts" htmlFor={id("start")} error={errors?.start_time?.message}>
          <Input id={id("start")} type="time" {...field("start_time")} />
        </FormField>
        <FormField label="Ends" htmlFor={id("end")} error={errors?.end_time?.message}>
          <Input id={id("end")} type="time" {...field("end_time")} />
        </FormField>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Venue" htmlFor={id("venue")} error={errors?.venue?.message}>
          <Input id={id("venue")} placeholder="e.g. Taj Lake Palace" {...field("venue")} />
        </FormField>
        <FormField label="City" htmlFor={id("city")} error={errors?.city?.message}>
          <Input id={id("city")} {...field("city")} />
        </FormField>
      </div>
      {withNotes && (
        <FormField label="Notes" htmlFor={id("notes")} error={errors?.notes?.message} hint="Visible to your crew.">
          <Textarea id={id("notes")} rows={3} {...field("notes")} />
        </FormField>
      )}
    </div>
  );
}
