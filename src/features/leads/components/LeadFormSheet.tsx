"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/app/FormField";
import { MoneyInput } from "@/components/app/MoneyInput";
import { OptionSelect } from "@/components/app/OptionSelect";
import { PhoneInput } from "@/components/app/PhoneInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { createLead, updateLead } from "../actions";
import { LEAD_SOURCE_LABELS, PICKABLE_SOURCES, sourceLabel } from "../constants";
import { createLeadSchema, leadFormSchema, type LeadFormInput } from "../schemas";

const SOURCE_OPTIONS = PICKABLE_SOURCES.map((s) => ({ value: s, label: LEAD_SOURCE_LABELS[s] }));

export const EMPTY_LEAD: LeadFormInput = {
  name: "",
  partner_name: "",
  phone: "",
  email: "",
  wedding_date: "",
  city: "",
  budget: null,
  source: "manual",
  events_note: "",
  notes: "",
  follow_up_on: "",
};

/** Add (no leadId) or edit (leadId) an enquiry in a side drawer; full-width on phones. */
export function LeadFormSheet({
  open,
  onOpenChange,
  leadId,
  defaults = EMPTY_LEAD,
  uncertain = [],
  banner,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leadId?: string;
  defaults?: LeadFormInput;
  /** Field names to highlight (pre-filled from a pasted chat and not certain). */
  uncertain?: readonly string[];
  banner?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const isEdit = !!leadId;
  const fromChat = !isEdit && defaults.source === "ai_paste";
  const guess = (k: string) => uncertain.includes(k);

  const form = useForm<LeadFormInput>({
    resolver: zodResolver(isEdit ? leadFormSchema : fromChat ? leadFormSchema : createLeadSchema),
    values: defaults,
  });
  const { register, control, handleSubmit, formState, reset } = form;
  const { errors, isSubmitting } = formState;

  const openLead = (id: string) => {
    const next = new URLSearchParams(params.toString());
    next.set("lead", id);
    router.push(`/app/enquiries?${next.toString()}`, { scroll: false });
  };

  async function onSubmit(values: LeadFormInput) {
    if (leadId) {
      const res = await updateLead(leadId, values);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Enquiry saved");
      onOpenChange(false);
      router.refresh();
      return;
    }

    // source and the original pasted text are not inputs on this form: they always come from how it was opened
    const res = await createLead(fromChat ? { ...values, source: "ai_paste", raw_message: defaults.raw_message } : values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    const dup = res.data.duplicateOf;
    if (dup) {
      toast.warning(`There's already an enquiry from this number (${dup.name}).`, {
        action: { label: "Open it", onClick: () => openLead(dup.id) },
        duration: 8000,
      });
    } else {
      toast.success("Enquiry added");
    }
    reset(EMPTY_LEAD);
    onOpenChange(false);
    if (pathname === "/app/enquiries") openLead(res.data.id);
    else router.push(`/app/enquiries/${res.data.id}`);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="data-[side=right]:w-full gap-0 p-0 data-[side=right]:sm:max-w-lg">
        <SheetHeader className="border-b p-4">
          <SheetTitle>{isEdit ? "Edit enquiry" : "Add enquiry"}</SheetTitle>
          <SheetDescription>
            {isEdit ? "Status is changed from the enquiry itself." : "Only name and phone are required."}
          </SheetDescription>
        </SheetHeader>

        <form
          id="lead-form"
          onSubmit={(e) => void handleSubmit(onSubmit)(e)}
          noValidate
          className="grid flex-1 grid-cols-2 content-start gap-4 overflow-y-auto p-4"
        >
          {banner && (
            <p className="col-span-2 rounded-lg bg-secondary p-3 text-sm" role="status">
              {banner}
            </p>
          )}
          <FormField label="Name" htmlFor="lf-name" required error={errors.name?.message} uncertain={guess("name")} className="col-span-2 sm:col-span-1">
            <Input id="lf-name" {...register("name")} aria-invalid={!!errors.name} />
          </FormField>
          <FormField label="Partner's name" htmlFor="lf-partner" uncertain={guess("partner_name")} className="col-span-2 sm:col-span-1">
            <Input id="lf-partner" {...register("partner_name")} />
          </FormField>
          <FormField label="Phone" htmlFor="lf-phone" required error={errors.phone?.message} uncertain={guess("phone")} className="col-span-2 sm:col-span-1">
            <PhoneInput id="lf-phone" {...register("phone")} aria-invalid={!!errors.phone} />
          </FormField>
          <FormField label="Email" htmlFor="lf-email" error={errors.email?.message} uncertain={guess("email")} className="col-span-2 sm:col-span-1">
            <Input id="lf-email" type="email" {...register("email")} aria-invalid={!!errors.email} />
          </FormField>
          <FormField label="Wedding date" htmlFor="lf-date" error={errors.wedding_date?.message} uncertain={guess("wedding_date")}>
            <Input id="lf-date" type="date" {...register("wedding_date")} />
          </FormField>
          <FormField label="City" htmlFor="lf-city" uncertain={guess("city")}>
            <Input id="lf-city" {...register("city")} />
          </FormField>
          <FormField label="Budget" htmlFor="lf-budget" error={errors.budget?.message} uncertain={guess("budget")}>
            <MoneyInput
              id="lf-budget"
              {...register("budget", { setValueAs: (v: unknown) => (v === "" || v === null ? null : Number(v)) })}
              aria-invalid={!!errors.budget}
            />
          </FormField>
          <FormField label="Source" htmlFor="lf-source" error={errors.source?.message}>
            {isEdit || fromChat ? (
              <p className="flex h-9 items-center text-sm text-muted-foreground">{sourceLabel(defaults.source)}</p>
            ) : (
              <Controller
                control={control}
                name="source"
                render={({ field }) => (
                  <OptionSelect id="lf-source" value={field.value} onChange={field.onChange} options={SOURCE_OPTIONS} />
                )}
              />
            )}
          </FormField>
          <FormField label="Events" htmlFor="lf-events" uncertain={guess("events_note")} hint="e.g. Haldi 28 Dec, Wedding 30 Dec" className="col-span-2">
            <Input id="lf-events" {...register("events_note")} />
          </FormField>
          <FormField label="Next follow-up" htmlFor="lf-follow" className="col-span-2 sm:col-span-1">
            <Input id="lf-follow" type="date" {...register("follow_up_on")} />
          </FormField>
          <FormField label="Notes" htmlFor="lf-notes" uncertain={guess("notes")} className="col-span-2">
            <Textarea id="lf-notes" rows={3} {...register("notes")} />
          </FormField>
        </form>

        <SheetFooter className="flex-row justify-end border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="lead-form" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            {isEdit ? "Save" : "Add enquiry"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
