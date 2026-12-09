"use client";

import { Plus, X } from "lucide-react";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { MoneyInput } from "@/components/app/MoneyInput";
import { OptionSelect, type Option } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CatalogRole } from "@/features/settings/packagePricing";
import { formatMoney } from "@/lib/money";
import type { CrewLineValues, QuoteFormValues } from "../schemas";

const DAY_OPTIONS: Option[] = [
  { value: "full", label: "Full day" },
  { value: "half", label: "Half day" },
];

const rate = (role: CatalogRole | undefined, day: "full" | "half") =>
  role ? Math.round(day === "half" ? role.half_day_rate : role.full_day_rate) : 0;

/** Crew for one event: qty × role × full/half day at a price (from the day rate, editable). */
export function QuoteCrewLines({ eventIndex, roles }: { eventIndex: number; roles: CatalogRole[] }) {
  const { control, register, setValue, formState } = useFormContext<QuoteFormValues>();
  const base = `events.${eventIndex}.crew` as const;
  const { fields, append, remove } = useFieldArray({ control, name: base });
  const rows = (useWatch({ control, name: base }) ?? []) as CrewLineValues[];
  const errors = formState.errors.events?.[eventIndex]?.crew;
  const byId = new Map(roles.map((r) => [r.id, r]));
  const options = roles.map((r) => ({ value: r.id, label: r.name }));

  function reprice(i: number, roleId: string, day: "full" | "half") {
    const role = byId.get(roleId);
    setValue(`${base}.${i}.unit_price`, rate(role, day), { shouldDirty: true });
    if (role) setValue(`${base}.${i}.description`, role.name, { shouldDirty: true });
  }

  return (
    <div className="flex flex-col gap-2">
      {fields.length > 0 && (
        <div className="hidden grid-cols-[4.5rem_minmax(0,1fr)_8rem_8rem_6rem_var(--icon-col)] gap-2 px-0.5 text-xs text-muted-foreground sm:grid">
          <span>Qty</span>
          <span>Crew</span>
          <span>Day</span>
          <span>Price each</span>
          <span className="text-right">Amount</span>
          <span />
        </div>
      )}
      {fields.map((f, i) => {
        const row = rows[i];
        const amount = row && Number.isFinite(row.qty) && Number.isFinite(row.unit_price) ? row.qty * row.unit_price : null;
        const e = errors?.[i];
        return (
          <div key={f.id} className="flex flex-col gap-1">
            <div className="grid grid-cols-[4rem_minmax(0,1fr)_var(--icon-col)] gap-2 sm:grid-cols-[4.5rem_minmax(0,1fr)_8rem_8rem_6rem_var(--icon-col)] sm:items-center">
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                aria-label="How many"
                className="tabular-nums"
                {...register(`${base}.${i}.qty`, { valueAsNumber: true })}
                aria-invalid={!!e?.qty}
              />
              <Controller
                control={control}
                name={`${base}.${i}.role_id`}
                render={({ field }) => (
                  <OptionSelect
                    value={field.value || null}
                    onChange={(v) => {
                      field.onChange(v);
                      reprice(i, v, row?.day ?? "full");
                    }}
                    options={options}
                    placeholder="Crew role"
                    invalid={!!e?.role_id}
                  />
                )}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remove crew line"
                className="text-muted-foreground hover:text-destructive sm:order-last"
                onClick={() => remove(i)}
              >
                <X />
              </Button>
              <div className="col-span-3 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2 sm:contents">
                <Controller
                  control={control}
                  name={`${base}.${i}.day`}
                  render={({ field }) => (
                    <OptionSelect
                      value={field.value}
                      onChange={(v) => {
                        const day = v === "half" ? "half" : "full";
                        field.onChange(day);
                        reprice(i, row?.role_id ?? "", day);
                      }}
                      options={DAY_OPTIONS}
                    />
                  )}
                />
                <MoneyInput aria-label="Price each" {...register(`${base}.${i}.unit_price`, { valueAsNumber: true })} aria-invalid={!!e?.unit_price} />
                <span className="min-w-16 text-right text-sm tabular-nums">{amount === null ? "—" : formatMoney(amount)}</span>
              </div>
            </div>
            {byId.get(row?.role_id ?? "")?.rate_missing && (
              <p role="status" className="text-xs text-destructive">
                Rate missing for this role. Type a price, or set the role&apos;s rate in Settings.
              </p>
            )}
            {(e?.qty || e?.role_id || e?.unit_price) && (
              <p className="text-xs text-destructive">{e.role_id?.message ?? e.qty?.message ?? e.unit_price?.message}</p>
            )}
          </div>
        );
      })}
      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={roles.length === 0}
          onClick={() => {
            const role = roles[0];
            if (role) append({ role_id: role.id, description: role.name, qty: 1, day: "full", unit_price: rate(role, "full") });
          }}
        >
          <Plus /> Add crew
        </Button>
      </div>
    </div>
  );
}
