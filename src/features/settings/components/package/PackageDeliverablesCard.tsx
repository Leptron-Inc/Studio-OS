"use client";

import { Plus, X } from "lucide-react";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { CatalogDeliverable } from "../../packagePricing";
import type { PackageInput } from "../../schemas";

export function PackageDeliverablesCard({ deliverables }: { deliverables: CatalogDeliverable[] }) {
  const { control, register, setValue } = useFormContext<PackageInput>();
  const { fields, append, remove } = useFieldArray({ control, name: "items.deliverables" });
  const rows = useWatch({ control, name: "items.deliverables" }) ?? [];
  const byId = new Map(deliverables.map((d) => [d.id, d]));
  const options = deliverables.map((d) => ({ value: d.id, label: d.name }));
  const unused = deliverables.find((d) => !rows.some((r) => r.deliverable_type_id === d.id));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Deliverables</CardTitle>
        <CardDescription>What the couple receives. The spec shows on the quote, e.g. &quot;500 photos&quot;.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {fields.map((f, i) => (
          <div key={f.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <Controller
              control={control}
              name={`items.deliverables.${i}.deliverable_type_id`}
              render={({ field }) => (
                <OptionSelect
                  value={field.value || null}
                  onChange={(v) => {
                    field.onChange(v);
                    setValue(`items.deliverables.${i}.spec`, byId.get(v)?.default_spec ?? "");
                  }}
                  options={options}
                  placeholder="Deliverable"
                />
              )}
            />
            <Input
              aria-label="Spec"
              placeholder="Spec"
              className="col-span-1 row-start-2 sm:row-start-auto"
              {...register(`items.deliverables.${i}.spec`)}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Remove deliverable"
              className="col-start-2 row-start-1 text-muted-foreground hover:text-destructive sm:col-start-auto sm:row-start-auto"
              onClick={() => remove(i)}
            >
              <X />
            </Button>
          </div>
        ))}
        <div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!unused}
            onClick={() => unused && append({ deliverable_type_id: unused.id, spec: unused.default_spec ?? "" })}
          >
            <Plus /> Add deliverable
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
