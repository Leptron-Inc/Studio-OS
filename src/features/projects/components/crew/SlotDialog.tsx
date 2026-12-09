"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/app/FormField";
import { MoneyInput } from "@/components/app/MoneyInput";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { addSlot, updateSlot } from "../../crew/actions";
import type { CrewRoleOption } from "../../crew/queries";
import { slotFormSchema, type SlotFormInput } from "../../crew/schemas";

export type SlotDialogMode =
  | { kind: "add"; eventId: string }
  | { kind: "edit"; slotId: string; label: string; day_type: "full" | "half"; rate: number | null };

const EMPTY: SlotFormInput = { crew_role_id: "", day_type: "full", rate: null, label: "" };

/** Add a crew slot (role, full/half day, rate) or edit one. The rate is money: owner/manager only. */
export function SlotDialog({
  open,
  onOpenChange,
  mode,
  roles,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: SlotDialogMode;
  roles: CrewRoleOption[];
  /** Called after a successful save, once the dialog is closed: the caller refreshes the page and shows pending. */
  onSaved: () => void;
}) {
  const editing = mode.kind === "edit";
  const defaults: SlotFormInput = editing ? { crew_role_id: "", day_type: mode.day_type, rate: mode.rate, label: mode.label } : EMPTY;
  const { register, control, handleSubmit, formState, setValue, reset } = useForm<SlotFormInput>({
    resolver: zodResolver(slotFormSchema),
    values: defaults,
  });
  const roleId = useWatch({ control, name: "crew_role_id" });
  const dayType = useWatch({ control, name: "day_type" });
  const [rateTouched, setRateTouched] = useState(false);

  // Adding: prefill the rate from the crew role until the user types their own.
  useEffect(() => {
    if (editing || rateTouched) return;
    const role = roles.find((r) => r.id === roleId);
    setValue("rate", role && !role.rate_missing ? (dayType === "half" ? role.half_day_rate : role.full_day_rate) : null);
  }, [editing, rateTouched, roleId, dayType, roles, setValue]);

  async function onSubmit(values: SlotFormInput) {
    if (!editing && values.crew_role_id === "") return void toast.error("Pick a crew role");
    const res = editing
      ? await updateSlot(mode.slotId, { day_type: values.day_type, rate: values.rate, label: values.label })
      : await addSlot(mode.eventId, values);
    if (!res.ok) return void toast.error(res.error);
    toast.success(editing ? "Slot saved" : "Slot added");
    if (!editing) {
      reset(EMPTY);
      setRateTouched(false);
    }
    onOpenChange(false);
    onSaved();
  }

  const roleOptions = roles.map((r) => ({ value: r.id, label: r.name }));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit crew slot" : "Add crew slot"}</DialogTitle>
          <DialogDescription>The rate is what this slot pays. It&apos;s only visible to owners and managers.</DialogDescription>
        </DialogHeader>
        <form id="slot-form" onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          {!editing && (
            <FormField label="Crew role" htmlFor="slot-role" required>
              <Controller
                control={control}
                name="crew_role_id"
                render={({ field }) => (
                  <OptionSelect id="slot-role" value={field.value || null} onChange={field.onChange} options={roleOptions} placeholder="Pick a role" />
                )}
              />
            </FormField>
          )}
          <FormField label="Day">
            <Controller
              control={control}
              name="day_type"
              render={({ field }) => (
                <div role="group" aria-label="Day type" className="grid grid-cols-2 gap-2">
                  {(["full", "half"] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={field.value === d}
                      onClick={() => field.onChange(d)}
                      className={cn(
                        "min-h-9 rounded-lg border text-sm font-medium pointer-coarse:min-h-11",
                        field.value === d ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted",
                      )}
                    >
                      {d === "full" ? "Full day" : "Half day"}
                    </button>
                  ))}
                </div>
              )}
            />
          </FormField>
          <FormField
            label="Rate"
            htmlFor="slot-rate"
            error={formState.errors.rate?.message}
            hint={
              editing
                ? "Leave blank for no rate."
                : roles.find((r) => r.id === roleId)?.rate_missing
                  ? "Rate missing for this role. Type a rate for this slot, or set the role's rate in Settings."
                  : "Starts from the crew role's rate. Change it for this slot if needed."
            }
          >
            <MoneyInput
              id="slot-rate"
              {...register("rate", {
                setValueAs: (v: string) => (v === "" || v === null ? null : Number(v)),
                onChange: () => setRateTouched(true),
              })}
              aria-invalid={!!formState.errors.rate}
            />
          </FormField>
          <FormField label="Label" htmlFor="slot-label" error={formState.errors.label?.message} hint="Optional. Defaults to the role name, e.g. Candid Photographer #2.">
            <Input id="slot-label" {...register("label")} />
          </FormField>
        </form>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="slot-form" disabled={formState.isSubmitting}>
            {formState.isSubmitting && <Loader2 className="animate-spin" />}
            {editing ? "Save slot" : "Add slot"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
