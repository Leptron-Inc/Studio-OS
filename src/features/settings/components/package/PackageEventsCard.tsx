"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useFieldArray, useFormContext } from "react-hook-form";
import type { Option } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EVENT_NAME_CHIPS, type PackageInput } from "../../schemas";
import { EventCrewLines } from "./EventCrewLines";

export function PackageEventsCard({ roleOptions }: { roleOptions: Option[] }) {
  const { control, register, formState } = useFormContext<PackageInput>();
  const { fields, append, remove, move } = useFieldArray({ control, name: "items.events" });
  const errors = formState.errors.items?.events;

  const addEvent = (name: string) =>
    append({ name, crew: roleOptions[0] ? [{ crew_role_id: roleOptions[0].value, qty: 1, day: "full" }] : [] });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Events &amp; crew</CardTitle>
        <CardDescription>
          The events this package usually covers, and who you send to each. Dates are set on the quote.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {roleOptions.length === 0 && (
          <p className="rounded-lg bg-status-amber px-4 py-3 text-sm text-status-amber-fg">
            Add crew roles first in{" "}
            <Link href="/app/settings/services" className="font-medium underline">
              Services &amp; crew roles
            </Link>
            .
          </p>
        )}

        {fields.map((f, i) => (
          <div key={f.id} className="flex flex-col gap-3 rounded-xl border p-3 sm:p-4">
            <div className="flex items-center gap-2">
              <Input
                aria-label="Event name"
                placeholder="Event name"
                className="font-medium"
                {...register(`items.events.${i}.name`)}
                aria-invalid={!!errors?.[i]?.name}
              />
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Move event up" disabled={i === 0} onClick={() => move(i, i - 1)}>
                <ArrowUp />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Move event down"
                disabled={i === fields.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Remove event"
                className="text-muted-foreground hover:text-destructive"
                onClick={() => remove(i)}
              >
                <Trash2 />
              </Button>
            </div>
            {errors?.[i]?.name && <p className="-mt-1 text-xs text-destructive">{errors[i]?.name?.message}</p>}
            <EventCrewLines eventIndex={i} roleOptions={roleOptions} />
          </div>
        ))}

        <div className="flex flex-col gap-2">
          <p className="text-xs text-muted-foreground">Add an event</p>
          <div className="flex flex-wrap gap-2">
            {EVENT_NAME_CHIPS.map((name) => (
              <Button key={name} type="button" variant="outline" size="sm" className="rounded-full" onClick={() => addEvent(name)}>
                <Plus /> {name}
              </Button>
            ))}
            <Button type="button" variant="ghost" size="sm" className="rounded-full" onClick={() => addEvent("")}>
              <Plus /> Other
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
