"use client";

import { useFormContext, useWatch } from "react-hook-form";
import { FormField } from "@/components/app/FormField";
import { MoneyInput } from "@/components/app/MoneyInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/money";
import type { PackageInput } from "../../schemas";

/** Package price: blank = use the calculated sum of rates. */
export function PackagePriceCard({ calculated }: { calculated: number }) {
  const { control, register, setValue, formState } = useFormContext<PackageInput>();
  const price = useWatch({ control, name: "price" });
  const hasOverride = typeof price === "number" && Number.isFinite(price);
  const diff = hasOverride ? calculated - price : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Price</CardTitle>
        <CardDescription>
          Calculated from your rates: <span className="font-medium text-foreground tabular-nums">{formatMoney(calculated)}</span>
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <FormField
          label="Package price"
          htmlFor="price"
          error={formState.errors.price?.message}
          hint={
            hasOverride
              ? diff > 0
                ? `${formatMoney(diff)} less than your rates`
                : diff < 0
                  ? `${formatMoney(-diff)} more than your rates`
                  : "Same as your rates"
              : "Leave blank to use the calculated price."
          }
        >
          <MoneyInput
            id="price"
            placeholder={String(calculated)}
            className="max-w-48"
            {...register("price", { setValueAs: (v: unknown) => (v === "" || v === null ? null : Number(v)) })}
            aria-invalid={!!formState.errors.price}
          />
        </FormField>
        {hasOverride && (
          <div>
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0"
              onClick={() => setValue("price", null, { shouldDirty: true })}
            >
              Use calculated price
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
