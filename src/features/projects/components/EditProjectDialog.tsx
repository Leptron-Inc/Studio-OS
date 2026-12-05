"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/app/FormField";
import { MoneyInput } from "@/components/app/MoneyInput";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { updateProject } from "../actions";
import { PROJECT_TYPE_LABELS } from "../constants";
import { editProjectSchema, type EditProjectInput } from "../schemas";

export function EditProjectDialog({
  open,
  onOpenChange,
  projectId,
  defaults,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  defaults: EditProjectInput;
}) {
  const router = useRouter();
  const { register, control, handleSubmit, formState } = useForm<EditProjectInput>({
    resolver: zodResolver(editProjectSchema),
    values: defaults,
  });
  const { errors, isSubmitting } = formState;
  const typeOptions = Object.entries(PROJECT_TYPE_LABELS).map(([value, label]) => ({ value, label }));
  if (!PROJECT_TYPE_LABELS[defaults.type]) typeOptions.push({ value: defaults.type, label: defaults.type });

  async function onSubmit(values: EditProjectInput) {
    const res = await updateProject(projectId, values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Project saved");
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit project</DialogTitle>
          <DialogDescription>The total is what the couple pays in all, including GST.</DialogDescription>
        </DialogHeader>
        <form id="edit-project" onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          <FormField label="Project name" htmlFor="ep-name" required error={errors.name?.message}>
            <Input id="ep-name" {...register("name")} aria-invalid={!!errors.name} />
          </FormField>
          <FormField label="Type" htmlFor="ep-type">
            <Controller
              control={control}
              name="type"
              render={({ field }) => <OptionSelect id="ep-type" value={field.value} onChange={field.onChange} options={typeOptions} />}
            />
          </FormField>
          <FormField
            label="Total amount"
            htmlFor="ep-total"
            error={errors.total_amount?.message}
            hint="The payment schedule (coming on the Payments tab) will show any difference."
          >
            <MoneyInput id="ep-total" {...register("total_amount", { valueAsNumber: true })} aria-invalid={!!errors.total_amount} />
          </FormField>
        </form>
        <DialogFooter>
          <Button type="submit" form="edit-project" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
