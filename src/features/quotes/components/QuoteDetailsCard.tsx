"use client";

import { useFormContext } from "react-hook-form";
import { FormField } from "@/components/app/FormField";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Catalog } from "@/features/settings/packagePricing";
import type { QuoteBuilderData } from "../queries";
import type { QuoteFormValues } from "../schemas";
import { ApplyPackageMenu } from "./ApplyPackageMenu";

export function QuoteDetailsCard({ packages, catalog }: { packages: QuoteBuilderData["packages"]; catalog: Catalog }) {
  const { register, formState } = useFormContext<QuoteFormValues>();
  const { errors } = formState;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle>Quote</CardTitle>
        <ApplyPackageMenu packages={packages} catalog={catalog} />
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_11rem]">
        <FormField label="Title" htmlFor="q-title" required error={errors.title?.message}>
          <Input id="q-title" {...register("title")} aria-invalid={!!errors.title} />
        </FormField>
        <FormField label="Valid until" htmlFor="q-valid" required error={errors.valid_until?.message}>
          <Input id="q-valid" type="date" {...register("valid_until")} aria-invalid={!!errors.valid_until} />
        </FormField>
      </CardContent>
    </Card>
  );
}
