"use client";

import { Plus, X } from "lucide-react";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/money";
import type { CatalogService } from "../../packagePricing";
import type { PackageInput } from "../../schemas";

export function PackageServicesCard({ services }: { services: CatalogService[] }) {
  const { control, register, setValue } = useFormContext<PackageInput>();
  const { fields, append, remove } = useFieldArray({ control, name: "items.services" });
  const rows = useWatch({ control, name: "items.services" }) ?? [];
  const byId = new Map(services.map((s) => [s.id, s]));
  const options = services.map((s) => ({ value: s.id, label: s.name }));
  const unused = services.find((s) => !rows.some((r) => r.service_id === s.id));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Services</CardTitle>
        <CardDescription>Add-ons included in this package.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {fields.map((f, i) => {
          const svc = byId.get(rows[i]?.service_id ?? "");
          const perUnit = svc?.input_type === "number";
          return (
            <div key={f.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2">
              <Controller
                control={control}
                name={`items.services.${i}.service_id`}
                render={({ field }) => (
                  <OptionSelect
                    value={field.value || null}
                    onChange={(v) => {
                      field.onChange(v);
                      if (byId.get(v)?.input_type !== "number") setValue(`items.services.${i}.qty`, 1);
                    }}
                    options={options}
                    placeholder="Service"
                  />
                )}
              />
              {perUnit ? (
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  aria-label="Quantity"
                  className="w-20 tabular-nums"
                  {...register(`items.services.${i}.qty`, { valueAsNumber: true })}
                />
              ) : (
                <span className="w-20 text-right text-sm text-muted-foreground tabular-nums">
                  {svc ? formatMoney(svc.price) : ""}
                </span>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remove service"
                className="text-muted-foreground hover:text-destructive"
                onClick={() => remove(i)}
              >
                <X />
              </Button>
            </div>
          );
        })}
        <div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!unused}
            onClick={() => unused && append({ service_id: unused.id, qty: 1 })}
          >
            <Plus /> Add service
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
