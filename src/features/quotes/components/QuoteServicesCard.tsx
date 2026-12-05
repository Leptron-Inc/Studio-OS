"use client";

import { Plus, X } from "lucide-react";
import Link from "next/link";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { MoneyInput } from "@/components/app/MoneyInput";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { CatalogService } from "@/features/settings/packagePricing";
import { formatMoney } from "@/lib/money";
import type { QuoteFormValues, ServiceLineValues } from "../schemas";

/** Add-ons (LED screen, live streaming…): service × qty × price (from Settings, editable). */
export function QuoteServicesCard({ services }: { services: CatalogService[] }) {
  const { control, register, setValue, formState } = useFormContext<QuoteFormValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "services" });
  const rows = (useWatch({ control, name: "services" }) ?? []) as ServiceLineValues[];
  const byId = new Map(services.map((s) => [s.id, s]));
  const options = services.map((s) => ({ value: s.id, label: s.name }));
  const unused = services.find((s) => !rows.some((r) => r.service_id === s.id)) ?? services[0];
  const errors = formState.errors.services;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Services</CardTitle>
        <CardDescription>Add-ons like an LED screen or live streaming.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {services.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No services yet. Add them in{" "}
            <Link href="/app/settings/services" className="font-medium underline">
              Settings
            </Link>
            .
          </p>
        )}
        {fields.map((f, i) => {
          const row = rows[i];
          const amount = row && Number.isFinite(row.qty) && Number.isFinite(row.unit_price) ? row.qty * row.unit_price : null;
          const e = errors?.[i];
          return (
            <div key={f.id} className="flex flex-col gap-1">
              <div className="grid grid-cols-[minmax(0,1fr)_var(--icon-col)] gap-2 sm:grid-cols-[minmax(0,1fr)_4.5rem_8rem_6rem_var(--icon-col)] sm:items-center">
                <Controller
                  control={control}
                  name={`services.${i}.service_id`}
                  render={({ field }) => (
                    <OptionSelect
                      value={field.value || null}
                      onChange={(v) => {
                        field.onChange(v);
                        const svc = byId.get(v);
                        if (svc) {
                          setValue(`services.${i}.description`, svc.name, { shouldDirty: true });
                          setValue(`services.${i}.unit_price`, Math.round(svc.price), { shouldDirty: true });
                        }
                      }}
                      options={options}
                      placeholder="Service"
                      invalid={!!e?.service_id}
                    />
                  )}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove service"
                  className="text-muted-foreground hover:text-destructive sm:order-last"
                  onClick={() => remove(i)}
                >
                  <X />
                </Button>
                <div className="col-span-2 grid grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-2 sm:contents">
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    aria-label="Quantity"
                    className="tabular-nums"
                    {...register(`services.${i}.qty`, { valueAsNumber: true })}
                    aria-invalid={!!e?.qty}
                  />
                  <MoneyInput aria-label="Price each" {...register(`services.${i}.unit_price`, { valueAsNumber: true })} aria-invalid={!!e?.unit_price} />
                  <span className="min-w-16 text-right text-sm tabular-nums">{amount === null ? "—" : formatMoney(amount)}</span>
                </div>
              </div>
              {(e?.service_id || e?.qty || e?.unit_price) && (
                <p className="text-xs text-destructive">{e.service_id?.message ?? e.qty?.message ?? e.unit_price?.message}</p>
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
              unused && append({ service_id: unused.id, description: unused.name, qty: 1, unit_price: Math.round(unused.price) })
            }
          >
            <Plus /> Add service
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
