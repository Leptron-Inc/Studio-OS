"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useFieldArray, useFormContext } from "react-hook-form";
import { EmptyState } from "@/components/app/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { CatalogRole } from "@/features/settings/packagePricing";
import { EVENT_NAME_CHIPS } from "../constants";
import { emptyEvent } from "../fromPackage";
import type { QuoteFormValues } from "../schemas";
import { QuoteEventRow } from "./QuoteEventRow";

export function QuoteEventsCard({ roles }: { roles: CatalogRole[] }) {
  const { control } = useFormContext<QuoteFormValues>();
  const { fields, append, remove, move } = useFieldArray({ control, name: "events" });

  const addEvent = (name: string) => append(emptyEvent(name, crypto.randomUUID()));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Events &amp; crew</CardTitle>
        <CardDescription>Each event with its date, venue and the crew you&apos;ll send. Crew prices come from your day rates.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {roles.length === 0 && (
          <p className="rounded-lg bg-status-amber px-4 py-3 text-sm text-status-amber-fg">
            Add crew roles and day rates in{" "}
            <Link href="/app/settings/services" className="font-medium underline">
              Services &amp; crew roles
            </Link>{" "}
            to price crew.
          </p>
        )}

        {fields.length === 0 && (
          <EmptyState title="No events yet" description="Tap an event below, or apply a package." />
        )}

        {fields.map((f, i) => (
          <QuoteEventRow
            key={f.id}
            index={i}
            count={fields.length}
            roles={roles}
            onMove={(to) => move(i, to)}
            onRemove={() => remove(i)}
          />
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
