"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { MoneyInput } from "@/components/app/MoneyInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { saveDeliverableTypes } from "../actions/lists";
import { deliverableTypesSchema, type DeliverableTypesInput } from "../schemas";
import { Cell, ListHeader } from "./ListParts";
import { SaveBar } from "./SaveBar";
import { SortableRow } from "./SortableRow";
import { useListEditor } from "./useListEditor";

const GRID = "sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_7rem_8rem]";

export function DeliverableTypesForm({ defaults }: { defaults: DeliverableTypesInput }) {
  const router = useRouter();
  const form = useForm<DeliverableTypesInput>({
    resolver: zodResolver(deliverableTypesSchema),
    values: defaults, // re-syncs after router.refresh() so new rows get their ids
  });
  const { register, control, handleSubmit, formState, reset, getValues } = form;
  const { errors, isSubmitting, isDirty } = formState;
  const { fields, append, remove, move } = useFieldArray({ control, name: "rows" });
  const { drag, requestRemove, confirm } = useListEditor(remove);

  async function onSubmit(values: DeliverableTypesInput) {
    const res = await saveDeliverableTypes(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    reset(values);
    toast.success("Deliverables saved");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Deliverables</CardTitle>
        <CardDescription>
          What you hand over. Turnaround sets the due date: days after the last event.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3">
          {fields.length > 0 && (
            <ListHeader grid={GRID}>
              <span>Deliverable</span>
              <span>Default spec</span>
              <span>Turnaround</span>
              <span>Price</span>
            </ListHeader>
          )}
          <div className="flex flex-col gap-2 sm:gap-1">
            {fields.map((f, i) => {
              const e = errors.rows?.[i];
              return (
                <SortableRow
                  key={f.id}
                  index={i}
                  count={fields.length}
                  drag={drag}
                  onMove={move}
                  removeLabel="Remove deliverable"
                  onRemove={() => requestRemove(i, !!getValues(`rows.${i}.dbId`), getValues(`rows.${i}.name`))}
                >
                  <div className={`grid grid-cols-2 gap-2 ${GRID}`}>
                    <div className="col-span-2 sm:col-span-1">
                      <Cell label="Deliverable" htmlFor={`dt-name-${i}`} error={e?.name?.message}>
                        <Input id={`dt-name-${i}`} placeholder="Highlight Film" {...register(`rows.${i}.name`)} aria-invalid={!!e?.name} />
                      </Cell>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <Cell label="Default spec" htmlFor={`dt-spec-${i}`} error={e?.default_spec?.message}>
                        <Input id={`dt-spec-${i}`} placeholder="4-5 minutes" {...register(`rows.${i}.default_spec`)} />
                      </Cell>
                    </div>
                    <Cell label="Turnaround (days)" htmlFor={`dt-days-${i}`} error={e?.turnaround_days?.message}>
                      <div className="relative">
                        <Input
                          id={`dt-days-${i}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          className="pr-11 tabular-nums"
                          {...register(`rows.${i}.turnaround_days`, { valueAsNumber: true })}
                          aria-invalid={!!e?.turnaround_days}
                        />
                        <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs text-muted-foreground">
                          days
                        </span>
                      </div>
                    </Cell>
                    <Cell label="Price" htmlFor={`dt-price-${i}`} error={e?.price?.message}>
                      <MoneyInput id={`dt-price-${i}`} {...register(`rows.${i}.price`, { valueAsNumber: true })} aria-invalid={!!e?.price} />
                    </Cell>
                  </div>
                </SortableRow>
              );
            })}
          </div>
          {fields.length === 0 && (
            <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
              No deliverables yet. Add what couples receive: photos, films, albums.
            </p>
          )}
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ name: "", default_spec: "", turnaround_days: 30, price: 0 })}
            >
              <Plus /> Add deliverable
            </Button>
          </div>
          <SaveBar sticky={false} dirty={isDirty} onReset={() => reset()}>
            <Button type="submit" disabled={isSubmitting || !isDirty}>
              {isSubmitting && <Loader2 className="animate-spin" />}
              Save deliverables
            </Button>
          </SaveBar>
        </form>
        <ConfirmDialog
          open={confirm.open}
          onOpenChange={confirm.onOpenChange}
          title={`Remove "${confirm.name}"?`}
          description="It's removed when you save. Deliverables already on projects are not changed."
          confirmLabel="Remove"
          onConfirm={confirm.onConfirm}
        />
      </CardContent>
    </Card>
  );
}
