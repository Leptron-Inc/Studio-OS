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
import { saveCrewRoles } from "../actions/lists";
import { crewRolesSchema, type CrewRolesInput } from "../schemas";
import { Cell, ListHeader } from "./ListParts";
import { SaveBar } from "./SaveBar";
import { SortableRow } from "./SortableRow";
import { useListEditor } from "./useListEditor";

const GRID = "sm:grid-cols-[minmax(0,1fr)_9rem_9rem]";

export function CrewRolesForm({ defaults }: { defaults: CrewRolesInput }) {
  const router = useRouter();
  const form = useForm<CrewRolesInput>({
    resolver: zodResolver(crewRolesSchema),
    values: defaults, // re-syncs after router.refresh() so new rows get their ids
  });
  const { register, control, handleSubmit, formState, reset, getValues } = form;
  const { errors, isSubmitting, isDirty } = formState;
  const { fields, append, remove, move } = useFieldArray({ control, name: "rows" });
  const { drag, requestRemove, confirm } = useListEditor(remove);

  async function onSubmit(values: CrewRolesInput) {
    const res = await saveCrewRoles(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    reset(values);
    toast.success("Crew roles saved");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Crew roles</CardTitle>
        <CardDescription>
          Day rates you charge the couple per person. Used to price crew in quotes and packages.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3">
          {fields.length > 0 && (
            <ListHeader grid={GRID}>
              <span>Role</span>
              <span>Full day</span>
              <span>Half day</span>
            </ListHeader>
          )}
          <div className="flex flex-col sm:gap-1">
            {fields.map((f, i) => {
              const e = errors.rows?.[i];
              return (
                <SortableRow
                  key={f.id}
                  index={i}
                  count={fields.length}
                  drag={drag}
                  onMove={move}
                  removeLabel="Remove role"
                  onRemove={() => requestRemove(i, !!getValues(`rows.${i}.dbId`), getValues(`rows.${i}.name`))}
                >
                  <div className={`grid gap-2 ${GRID}`}>
                    <Cell label="Role" htmlFor={`cr-name-${i}`} error={e?.name?.message}>
                      <Input id={`cr-name-${i}`} placeholder="Candid Photographer" {...register(`rows.${i}.name`)} aria-invalid={!!e?.name} />
                    </Cell>
                    <Cell label="Full day" htmlFor={`cr-full-${i}`} error={e?.full_day_rate?.message}>
                      <MoneyInput id={`cr-full-${i}`} {...register(`rows.${i}.full_day_rate`, { valueAsNumber: true })} aria-invalid={!!e?.full_day_rate} />
                    </Cell>
                    <Cell label="Half day" htmlFor={`cr-half-${i}`} error={e?.half_day_rate?.message}>
                      <MoneyInput id={`cr-half-${i}`} {...register(`rows.${i}.half_day_rate`, { valueAsNumber: true })} aria-invalid={!!e?.half_day_rate} />
                    </Cell>
                  </div>
                  {f.rate_missing && (
                    <p role="status" className="mt-1 text-xs text-destructive">
                      Rate missing for this role. Enter both rates and save.
                    </p>
                  )}
                </SortableRow>
              );
            })}
          </div>
          {fields.length === 0 && (
            <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
              No crew roles yet. Add the people you send to weddings.
            </p>
          )}
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ name: "", full_day_rate: 0, half_day_rate: 0 })}
            >
              <Plus /> Add role
            </Button>
          </div>
          <SaveBar sticky={false} dirty={isDirty} onReset={() => reset()}>
            <Button type="submit" disabled={isSubmitting || !isDirty}>
              {isSubmitting && <Loader2 className="animate-spin" />}
              Save crew roles
            </Button>
          </SaveBar>
        </form>
        <ConfirmDialog
          open={confirm.open}
          onOpenChange={confirm.onOpenChange}
          title={`Remove "${confirm.name}"?`}
          description="It's removed when you save. Crew slots already using this role keep their label but lose the role."
          confirmLabel="Remove"
          onConfirm={confirm.onConfirm}
        />
      </CardContent>
    </Card>
  );
}
