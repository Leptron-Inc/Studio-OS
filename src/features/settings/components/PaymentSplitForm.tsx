"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/money";
import { savePaymentSplit } from "../actions/paymentSplit";
import {
  DUE_ANCHOR_LABELS,
  DUE_ANCHORS,
  paymentSplitSchema,
  splitTotal,
  type DueAnchor,
  type PaymentSplitInput,
} from "../schemas";
import { Cell, ListHeader } from "./ListParts";
import { SaveBar } from "./SaveBar";
import { SortableRow } from "./SortableRow";
import { SplitTotal } from "./SplitTotal";
import { useListEditor } from "./useListEditor";

const GRID = "sm:grid-cols-[minmax(9rem,1fr)_4.5rem_10.5rem_4.5rem]";
const ANCHOR_OPTIONS = DUE_ANCHORS.map((a) => ({ value: a, label: DUE_ANCHOR_LABELS[a] }));
const EXAMPLE_TOTAL = 200000;

function whenText(anchor: DueAnchor, days: number): string {
  const d = Number.isFinite(days) ? days : 0;
  if (anchor === "on_booking") return "on booking";
  if (anchor === "before_first_event") return d ? `${d} days before the first event` : "on the first event";
  return d ? `${d} days after the last event` : "on the last event";
}

export function PaymentSplitForm({ defaults }: { defaults: PaymentSplitInput }) {
  const router = useRouter();
  const form = useForm<PaymentSplitInput>({
    resolver: zodResolver(paymentSplitSchema),
    values: defaults,
  });
  const { register, control, handleSubmit, formState, reset, setValue } = form;
  const { errors, isSubmitting, isDirty } = formState;
  const { fields, append, remove, move } = useFieldArray({ control, name: "rows" });
  // Split rows are cheap to re-add, so removal needs no confirm (nothing is deleted until Save).
  const { drag } = useListEditor(remove);

  const rows = useWatch({ control, name: "rows" }) ?? [];
  const total = splitTotal(rows);
  const balanced = total === 100;

  async function onSubmit(values: PaymentSplitInput) {
    const res = await savePaymentSplit(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    reset(values);
    toast.success("Payment split saved");
    router.refresh();
  }

  const rootError = errors.rows?.root?.message ?? errors.rows?.message;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Payment split</CardTitle>
          <CardDescription>
            How the package price is split into instalments. Every new project gets this schedule.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <ListHeader grid={GRID}>
            <span>Instalment</span>
            <span>Share</span>
            <span>Due</span>
            <span>Days</span>
          </ListHeader>
          <div className="flex flex-col sm:gap-1">
            {fields.map((f, i) => {
              const e = errors.rows?.[i];
              const anchor = rows[i]?.anchor ?? "on_booking";
              return (
                <SortableRow
                  key={f.id}
                  index={i}
                  count={fields.length}
                  drag={drag}
                  onMove={move}
                  removeLabel="Remove instalment"
                  onRemove={() => remove(i)}
                >
                  {/* Phones: Instalment, then Due on its own row (long labels), then Share + Days side by side */}
                  <div className={`grid grid-cols-2 gap-2 ${GRID}`}>
                    <div className="col-span-2 sm:col-span-1">
                      <Cell label="Instalment" htmlFor={`ps-name-${i}`} error={e?.name?.message}>
                        <Input id={`ps-name-${i}`} placeholder="Advance" {...register(`rows.${i}.name`)} aria-invalid={!!e?.name} />
                      </Cell>
                    </div>
                    <div className="max-sm:order-1">
                      <Cell label="Share" htmlFor={`ps-pct-${i}`} error={e?.percent?.message}>
                        <div className="relative">
                          <Input
                            id={`ps-pct-${i}`}
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={100}
                            step="any"
                            className="pr-7 tabular-nums"
                            {...register(`rows.${i}.percent`, { valueAsNumber: true })}
                            aria-invalid={!!e?.percent}
                          />
                          <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-sm text-muted-foreground">
                            %
                          </span>
                        </div>
                      </Cell>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <Cell label="Due" htmlFor={`ps-anchor-${i}`}>
                        <Controller
                          control={control}
                          name={`rows.${i}.anchor`}
                          render={({ field }) => (
                            <OptionSelect
                              id={`ps-anchor-${i}`}
                              value={field.value}
                              onChange={(v) => {
                                field.onChange(v);
                                if (v === "on_booking") setValue(`rows.${i}.offset_days`, 0, { shouldDirty: true });
                              }}
                              options={ANCHOR_OPTIONS}
                            />
                          )}
                        />
                      </Cell>
                    </div>
                    <div className="max-sm:order-1">
                      <Cell label="Days" htmlFor={`ps-days-${i}`} error={e?.offset_days?.message}>
                        <Input
                          id={`ps-days-${i}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          className="tabular-nums read-only:bg-muted/50 read-only:text-muted-foreground"
                          readOnly={anchor === "on_booking"}
                          tabIndex={anchor === "on_booking" ? -1 : undefined}
                          {...register(`rows.${i}.offset_days`, { valueAsNumber: true })}
                          aria-invalid={!!e?.offset_days}
                        />
                      </Cell>
                    </div>
                  </div>
                </SortableRow>
              );
            })}
          </div>
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={fields.length >= 10}
              onClick={() =>
                append({
                  name: "",
                  percent: Math.max(0, Math.round((100 - total) * 100) / 100),
                  anchor: "after_last_event",
                  offset_days: 0,
                })
              }
            >
              <Plus /> Add instalment
            </Button>
          </div>
          {rootError && <p className="text-sm text-destructive">{rootError}</p>}
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader>
          <CardTitle>Example: a {formatMoney(EXAMPLE_TOTAL)} wedding</CardTitle>
          <CardDescription>This is what the couple sees on the quote link.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y text-sm">
            {rows.map((r, i) => {
              const pct = Number.isFinite(r.percent) ? r.percent : 0;
              return (
                <li key={fields[i]?.id ?? i} className="flex items-baseline justify-between gap-4 py-2">
                  <span className="min-w-0">
                    <span className="font-medium">{r.name || "Untitled"}</span>{" "}
                    <span className="text-muted-foreground">
                      · {pct}% {whenText(r.anchor, r.offset_days)}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">{formatMoney(Math.round((EXAMPLE_TOTAL * pct) / 100))}</span>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      <SaveBar dirty={isDirty} onReset={() => reset()} message={<SplitTotal total={total} />}>
        <Button type="submit" disabled={isSubmitting || !isDirty || !balanced}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          Save split
        </Button>
      </SaveBar>
    </form>
  );
}
