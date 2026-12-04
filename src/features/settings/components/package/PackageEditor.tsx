"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { FormField } from "@/components/app/FormField";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { deletePackage, savePackage } from "../../actions/packages";
import { calculatePackagePrice, type Catalog } from "../../packagePricing";
import { packageSchema, type PackageInput } from "../../schemas";
import { SaveBar } from "../SaveBar";
import { PackageDeliverablesCard } from "./PackageDeliverablesCard";
import { PackageEventsCard } from "./PackageEventsCard";
import { PackagePriceCard } from "./PackagePriceCard";
import { PackageServicesCard } from "./PackageServicesCard";

export function PackageEditor({ defaults, catalog }: { defaults: PackageInput; catalog: Catalog }) {
  const router = useRouter();
  const form = useForm<PackageInput>({
    resolver: zodResolver(packageSchema),
    defaultValues: defaults,
  });
  const { register, control, handleSubmit, formState, reset } = form;
  const { errors, isSubmitting, isDirty } = formState;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, startDelete] = useTransition();

  const items = useWatch({ control, name: "items" });
  const calculated = calculatePackagePrice(items, catalog);
  const roleOptions = catalog.roles.map((r) => ({ value: r.id, label: r.name }));
  const isNew = !defaults.id;

  async function onSubmit(values: PackageInput) {
    const res = await savePackage(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    reset(values);
    toast.success(isNew ? "Package created" : "Package saved");
    router.push("/app/settings/packages");
  }

  function onDelete() {
    if (!defaults.id) return;
    const id = defaults.id;
    startDelete(async () => {
      const res = await deletePackage({ id });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Package deleted");
      router.push("/app/settings/packages");
    });
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex max-w-3xl flex-col gap-6">
        <Card>
          <CardContent className="grid gap-5">
            <FormField label="Package name" htmlFor="pkg-name" required error={errors.name?.message}>
              <Input id="pkg-name" placeholder="Gold: 3-day wedding" {...register("name")} aria-invalid={!!errors.name} />
            </FormField>
            <FormField label="Description" htmlFor="pkg-desc" error={errors.description?.message} hint="Optional. Shown only to your team.">
              <Textarea id="pkg-desc" rows={2} {...register("description")} />
            </FormField>
          </CardContent>
        </Card>

        <PackageEventsCard roleOptions={roleOptions} />
        <PackageServicesCard services={catalog.services} />
        <PackageDeliverablesCard deliverables={catalog.deliverables} />
        <PackagePriceCard calculated={calculated} />

        <SaveBar dirty={isDirty} onReset={isNew ? undefined : () => reset()}>
          {!isNew && (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              disabled={deleting || isSubmitting}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 /> <span className="hidden sm:inline">Delete</span>
            </Button>
          )}
          <Button type="submit" disabled={isSubmitting || deleting || (!isNew && !isDirty)}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            {isNew ? "Create package" : "Save package"}
          </Button>
        </SaveBar>
      </form>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete "${defaults.name}"?`}
        description="Quotes already made from this package are not changed."
        onConfirm={onDelete}
      />
    </FormProvider>
  );
}
