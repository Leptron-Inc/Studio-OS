"use client";

import { Plus, X } from "lucide-react";
import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { OptionSelect, type Option } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PackageInput } from "../../schemas";

const DAY_OPTIONS: Option[] = [
  { value: "full", label: "Full day" },
  { value: "half", label: "Half day" },
];

/** Crew lines for one event template: role × qty × full/half day. */
export function EventCrewLines({ eventIndex, roleOptions }: { eventIndex: number; roleOptions: Option[] }) {
  const { control, register, formState } = useFormContext<PackageInput>();
  const { fields, append, remove } = useFieldArray({
    control,
    name: `items.events.${eventIndex}.crew`,
  });
  const errors = formState.errors.items?.events?.[eventIndex]?.crew;

  return (
    <div className="flex flex-col gap-2">
      {fields.map((f, i) => (
        <div key={f.id} className="flex flex-col gap-1">
          <div className="grid grid-cols-[4rem_minmax(0,1fr)_auto] gap-2 sm:grid-cols-[4.5rem_minmax(0,1fr)_8.5rem_auto]">
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              aria-label="How many"
              className="row-start-2 tabular-nums sm:row-start-auto"
              {...register(`items.events.${eventIndex}.crew.${i}.qty`, { valueAsNumber: true })}
              aria-invalid={!!errors?.[i]?.qty}
            />
            <Controller
              control={control}
              name={`items.events.${eventIndex}.crew.${i}.crew_role_id`}
              render={({ field }) => (
                <OptionSelect
                  value={field.value || null}
                  onChange={field.onChange}
                  options={roleOptions}
                  className="col-span-2 row-start-1 sm:col-span-1 sm:row-start-auto"
                  placeholder="Crew role"
                  invalid={!!errors?.[i]?.crew_role_id}
                />
              )}
            />
            <Controller
              control={control}
              name={`items.events.${eventIndex}.crew.${i}.day`}
              render={({ field }) => (
                <OptionSelect
                  value={field.value}
                  onChange={field.onChange}
                  options={DAY_OPTIONS}
                  className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto"
                />
              )}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Remove crew line"
              className="col-start-3 row-start-1 text-muted-foreground hover:text-destructive sm:col-start-auto sm:row-start-auto"
              onClick={() => remove(i)}
            >
              <X />
            </Button>
          </div>
          {(errors?.[i]?.qty || errors?.[i]?.crew_role_id) && (
            <p className="text-xs text-destructive">
              {errors?.[i]?.crew_role_id?.message ?? errors?.[i]?.qty?.message}
            </p>
          )}
        </div>
      ))}
      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={roleOptions.length === 0}
          onClick={() => append({ crew_role_id: roleOptions[0]?.value ?? "", qty: 1, day: "full" })}
        >
          <Plus /> Add crew
        </Button>
      </div>
    </div>
  );
}
