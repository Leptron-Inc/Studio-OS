"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/app/FormField";
import { PhoneInput } from "@/components/app/PhoneInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { updateStudioDetails } from "../actions/studio";
import { studioDetailsSchema, type StudioDetailsInput } from "../schemas";
import { SaveBar } from "./SaveBar";

export function StudioDetailsForm({
  defaults,
  logoSlot,
}: {
  defaults: StudioDetailsInput;
  logoSlot: ReactNode;
}) {
  const router = useRouter();
  const form = useForm<StudioDetailsInput>({
    resolver: zodResolver(studioDetailsSchema),
    defaultValues: defaults,
  });
  const { register, handleSubmit, formState, reset } = form;
  const { errors, isSubmitting, isDirty } = formState;

  async function onSubmit(values: StudioDetailsInput) {
    const res = await updateStudioDetails(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    reset(values);
    toast.success("Studio details saved");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Studio details</CardTitle>
          <CardDescription>Shown on quotes, the client portal and your enquiry form.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <FormField label="Logo" className="sm:col-span-2">
            {logoSlot}
          </FormField>
          <FormField label="Studio name" htmlFor="name" required error={errors.name?.message}>
            <Input id="name" {...register("name")} aria-invalid={!!errors.name} />
          </FormField>
          <FormField label="WhatsApp number" htmlFor="whatsapp" required error={errors.whatsapp?.message}>
            <PhoneInput id="whatsapp" {...register("whatsapp")} aria-invalid={!!errors.whatsapp} />
          </FormField>
          <FormField label="Email" htmlFor="email" error={errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" {...register("email")} aria-invalid={!!errors.email} />
          </FormField>
          <FormField label="City" htmlFor="city" required error={errors.city?.message}>
            <Input id="city" {...register("city")} aria-invalid={!!errors.city} />
          </FormField>
          <FormField label="Address" htmlFor="address" error={errors.address?.message} className="sm:col-span-2">
            <Textarea id="address" rows={2} {...register("address")} />
          </FormField>
          <FormField
            label="GSTIN"
            htmlFor="gstin"
            error={errors.gstin?.message}
            hint="Optional. Printed on quotes and invoices."
          >
            <Input
              id="gstin"
              className="uppercase"
              placeholder="27ABCDE1234F1Z5"
              maxLength={15}
              {...register("gstin")}
              aria-invalid={!!errors.gstin}
            />
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>UPI payments</CardTitle>
          <CardDescription>
            Couples pay the advance to this UPI ID from the quote link (button on phones, QR on laptops).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <FormField label="UPI ID" htmlFor="upi_id" error={errors.upi_id?.message}>
            <Input
              id="upi_id"
              placeholder="studio@okhdfcbank"
              autoCapitalize="none"
              spellCheck={false}
              {...register("upi_id")}
              aria-invalid={!!errors.upi_id}
            />
          </FormField>
          <FormField
            label="Payee name"
            htmlFor="upi_payee_name"
            error={errors.upi_payee_name?.message}
            hint="As it appears in UPI apps. Leave blank to use your studio name."
          >
            <Input id="upi_payee_name" {...register("upi_payee_name")} />
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Default quote terms</CardTitle>
          <CardDescription>Added to every new quote. You can edit them per quote.</CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            id="default_terms"
            rows={7}
            aria-label="Default quote terms"
            {...register("default_terms")}
            aria-invalid={!!errors.default_terms}
          />
          {errors.default_terms && (
            <p className="mt-1.5 text-xs text-destructive">{errors.default_terms.message}</p>
          )}
        </CardContent>
      </Card>

      <SaveBar dirty={isDirty} onReset={() => reset()}>
        <Button type="submit" disabled={isSubmitting || !isDirty}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          Save changes
        </Button>
      </SaveBar>
    </form>
  );
}
