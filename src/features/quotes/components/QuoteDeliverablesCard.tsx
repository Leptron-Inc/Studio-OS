"use client";

import { Plus, X } from "lucide-react";
import Link from "next/link";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { MoneyInput } from "@/components/app/MoneyInput";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { CatalogDeliverable } from "@/features/settings/packagePricing";
import type { DeliverableLineValues, QuoteFormValues } from "../schemas";

/** What the couple receives, each with a spec ("500 photos", "4-5 min") and an optional price. */
export function QuoteDeliverablesCard({ deliverables }: { deliverables: CatalogDeliverable[] }) {
  const { control, register, setValue, formState } = useFormContext<QuoteFormValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "deliverables" });
  const rows = (useWatch({ control, name: "deliverables" }) ?? []) as DeliverableLineValues[];
  const byId = new Map(deliverables.map((d) => [d.id, d]));
  const options = deliverables.map((d) => ({ value: d.id, label: d.name }));
  const unused = deliverables.find((d) => !rows.some((r) => r.deliverable_type_id === d.id)) ?? deliverables[0];
  const errors = formState.errors.deliverables;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Deliverables</CardTitle>
        <CardDescription>What the couple receives. The spec shows on the quote, e.g. &quot;500 photos&quot;.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {deliverables.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No deliverables yet. Add them in{" "}
            <Link href="/app/settings/deliverables" className="font-medium underline">
              Settings
            </Link>
            .
          </p>
        )}
        {fields.map((f, i) => {
          const e = errors?.[i];
          return (
            <div key={f.id} className="flex flex-col gap-1">
              <div className="grid grid-cols-[minmax(0,1fr)_var(--icon-col)] gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_8rem_var(--icon-col)] sm:items-center">
                <Controller
                  control={control}
                  name={`deliverables.${i}.deliverable_type_id`}
                  render={({ field }) => (
                    <OptionSelect
                      value={field.value || null}
                      onChange={(v) => {
                        field.onChange(v);
                        const d = byId.get(v);
                        if (d) {
                          setValue(`deliverables.${i}.description`, d.name, { shouldDirty: true });
                          setValue(`deliverables.${i}.spec`, d.default_spec ?? "", { shouldDirty: true });
                          setValue(`deliverables.${i}.unit_price`, Math.round(d.price), { shouldDirty: true });
                        }
                      }}
                      options={options}
                      placeholder="Deliverable"
                      invalid={!!e?.deliverable_type_id}
                    />
                  )}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove deliverable"
                  className="text-muted-foreground hover:text-destructive sm:order-last"
                  onClick={() => remove(i)}
                >
                  <X />
                </Button>
                <div className="col-span-2 grid grid-cols-[minmax(0,1fr)_8rem] gap-2 sm:contents">
                  <Input aria-label="Spec" placeholder="Spec, e.g. 500 photos" {...register(`deliverables.${i}.spec`)} aria-invalid={!!e?.spec} />
                  <MoneyInput aria-label="Price" {...register(`deliverables.${i}.unit_price`, { valueAsNumber: true })} aria-invalid={!!e?.unit_price} />
                </div>
              </div>
              {(e?.deliverable_type_id || e?.spec || e?.unit_price) && (
                <p className="text-xs text-destructive">
                  {e.deliverable_type_id?.message ?? e.spec?.message ?? e.unit_price?.message}
                </p>
              )}
            </div>
          );
        })}
        <div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!unused}
            onClick={() =>
              unused &&
              append({
                deliverable_type_id: unused.id,
                description: unused.name,
                spec: unused.default_spec ?? "",
                unit_price: Math.round(unused.price),
              })
            }
          >
            <Plus /> Add deliverable
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
