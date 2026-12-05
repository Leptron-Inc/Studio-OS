"use client";

import type { ReactNode } from "react";
import { useFormContext } from "react-hook-form";
import { MoneyInput } from "@/components/app/MoneyInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { QuoteFormValues } from "../schemas";
import type { TotalsResult } from "../totals";

function Row({ label, children, muted }: { label: ReactNode; children: ReactNode; muted?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 text-sm", muted && "text-muted-foreground")}>
      <span>{label}</span>
      <span className="tabular-nums">{children}</span>
    </div>
  );
}

/**
 * Subtotal, discount, GST and total, calculated live by computeQuoteTotals().
 * A package price overrides the total (incl. GST); discount and GST are then ignored.
 */
export function QuoteTotalsCard({ totals }: { totals: TotalsResult }) {
  const { register, setValue, watch, formState } = useFormContext<QuoteFormValues>();
  const { errors } = formState;
  const override = watch("total_override");
  const overridden = override !== null;
  const t = totals.ok ? totals.totals : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Price</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Row label="Subtotal">{t ? formatMoney(t.subtotal) : "—"}</Row>

        <div className={cn("flex flex-col gap-3", overridden && "opacity-50")}>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="q-discount" className="text-sm">
              Discount
            </label>
            <MoneyInput
              id="q-discount"
              className="w-32"
              readOnly={overridden}
              aria-disabled={overridden || undefined}
              {...register("discount", { valueAsNumber: true })}
              aria-invalid={!!errors.discount}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="q-gst" className="text-sm">
              GST %
            </label>
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground tabular-nums">{t && !overridden ? formatMoney(t.taxAmount) : ""}</span>
              <Input
                id="q-gst"
                type="number"
                inputMode="decimal"
                min={0}
                max={28}
                step={0.01}
                className="w-20 tabular-nums"
                readOnly={overridden}
                aria-disabled={overridden || undefined}
                {...register("tax_percent", { valueAsNumber: true })}
                aria-invalid={!!errors.tax_percent}
              />
            </div>
          </div>
        </div>
        {(errors.discount || errors.tax_percent) && !overridden && (
          <p className="text-xs text-destructive">{errors.discount?.message ?? errors.tax_percent?.message}</p>
        )}

        <div className="border-t pt-3">
          {overridden ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="q-override" className="text-sm font-medium">
                  Package price
                </label>
                <MoneyInput
                  id="q-override"
                  className="w-36 text-base font-semibold"
                  {...register("total_override", { valueAsNumber: true })}
                  aria-invalid={!!errors.total_override}
                />
              </div>
              {errors.total_override && <p className="text-xs text-destructive">{errors.total_override.message}</p>}
              <p className="text-xs text-muted-foreground">
                Final price incl. GST. Discount and GST above are ignored. Calculated total:{" "}
                <span className="tabular-nums">{t ? formatMoney(t.computedTotal) : "—"}</span>.
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="self-start"
                onClick={() => setValue("total_override", null, { shouldDirty: true, shouldValidate: true })}
              >
                Use the calculated total
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium">Total</span>
                <span className="text-2xl font-semibold tabular-nums">{t ? formatMoney(t.total) : "—"}</span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="self-start"
                onClick={() =>
                  setValue("total_override", t && t.computedTotal > 0 ? t.computedTotal : Number.NaN, { shouldDirty: true })
                }
              >
                Set a package price instead
              </Button>
            </div>
          )}
        </div>

        {!totals.ok && <p className="rounded-lg bg-status-red px-3 py-2 text-xs text-status-red-fg">{totals.error}</p>}
      </CardContent>
    </Card>
  );
}
