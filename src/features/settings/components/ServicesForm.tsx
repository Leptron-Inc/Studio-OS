"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { MoneyInput } from "@/components/app/MoneyInput";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { saveServices } from "../actions/lists";
import {
  SERVICE_INPUT_LABELS,
  SERVICE_INPUT_TYPES,
  servicesSchema,
  type ServicesInput,
} from "../schemas";
import { Cell, ListHeader } from "./ListParts";
import { SaveBar } from "./SaveBar";
import { SortableRow } from "./SortableRow";
import { useListEditor } from "./useListEditor";

const GRID = "sm:grid-cols-[minmax(0,1fr)_9rem_9rem]";
const TYPE_OPTIONS = SERVICE_INPUT_TYPES.map((t) => ({ value: t, label: SERVICE_INPUT_LABELS[t] }));

export function ServicesForm({ defaults }: { defaults: ServicesInput }) {
  const router = useRouter();
  const form = useForm<ServicesInput>({
    resolver: zodResolver(servicesSchema),
    values: defaults, // re-syncs after router.refresh() so new rows get their ids
  });
  const { register, control, handleSubmit, formState, reset, getValues } = form;
  const { errors, isSubmitting, isDirty } = formState;
  const { fields, append, remove, move } = useFieldArray({ control, name: "rows" });
  const { drag, requestRemove, confirm } = useListEditor(remove);

  async function onSubmit(values: ServicesInput) {
    const res = await saveServices(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    reset(values);
    toast.success("Services saved");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add-on services</CardTitle>
        <CardDescription>
          Extras like an LED screen or live streaming. &quot;Quantity&quot; services are priced per unit.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3">
          {fields.length > 0 && (
            <ListHeader grid={GRID}>
              <span>Service</span>
              <span>Asked as</span>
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
                  removeLabel="Remove service"
                  onRemove={() => requestRemove(i, !!getValues(`rows.${i}.dbId`), getValues(`rows.${i}.name`))}
                >
                  <div className={`grid gap-2 ${GRID}`}>
                    <Cell label="Service" htmlFor={`sv-name-${i}`} error={e?.name?.message}>
                      <Input id={`sv-name-${i}`} placeholder="LED Screen" {...register(`rows.${i}.name`)} aria-invalid={!!e?.name} />
                    </Cell>
                    <Cell label="Asked as" htmlFor={`sv-type-${i}`}>
                      <Controller
                        control={control}
                        name={`rows.${i}.input_type`}
                        render={({ field }) => (
                          <OptionSelect
                            id={`sv-type-${i}`}
                            value={field.value}
                            onChange={field.onChange}
                            options={TYPE_OPTIONS}
                          />
                        )}
                      />
                    </Cell>
                    <Cell label="Price" htmlFor={`sv-price-${i}`} error={e?.price?.message}>
                      <MoneyInput id={`sv-price-${i}`} {...register(`rows.${i}.price`, { valueAsNumber: true })} aria-invalid={!!e?.price} />
                    </Cell>
                  </div>
                </SortableRow>
              );
            })}
          </div>
          {fields.length === 0 && (
            <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
              No add-on services yet.
            </p>
          )}
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ name: "", input_type: "checkbox", price: 0 })}
            >
              <Plus /> Add service
            </Button>
          </div>
          <SaveBar sticky={false} dirty={isDirty} onReset={() => reset()}>
            <Button type="submit" disabled={isSubmitting || !isDirty}>
              {isSubmitting && <Loader2 className="animate-spin" />}
              Save services
            </Button>
          </SaveBar>
        </form>
        <ConfirmDialog
          open={confirm.open}
          onOpenChange={confirm.onOpenChange}
          title={`Remove "${confirm.name}"?`}
          description="It's removed when you save. Quotes that already include it are not changed."
          confirmLabel="Remove"
          onConfirm={confirm.onConfirm}
        />
      </CardContent>
    </Card>
  );
}
