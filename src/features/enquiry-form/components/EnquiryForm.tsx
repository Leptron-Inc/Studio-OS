"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { FormField } from "@/components/app/FormField";
import { PhoneInput } from "@/components/app/PhoneInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { todayIST } from "@/lib/dates";
import { submitEnquiry } from "../actions";
import { enquirySchema, type EnquiryInput, type EnquiryOutcome, type PublicStudio } from "../schemas";
import { EnquiryDone } from "./EnquiryDone";

const BIG = "h-11 text-base sm:h-10 sm:text-sm";

export function EnquiryForm({ studio }: { studio: PublicStudio }) {
  const form = useForm<EnquiryInput>({
    resolver: zodResolver(enquirySchema),
    defaultValues: { name: "", phone: "", email: "", wedding_date: "", city: "", message: "", hp_ref: "", elapsed_ms: 0 },
  });
  const { register, handleSubmit, formState, setError } = form;
  const { errors, isSubmitting } = formState;

  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = Date.now();
  }, []);

  const [done, setDone] = useState<{ outcome: EnquiryOutcome; name: string; wedding_date: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  async function onSubmit(values: EnquiryInput) {
    setFormError(null);
    const elapsed = shownAt.current ? Date.now() - shownAt.current : 0;
    const res = await submitEnquiry(studio.slug, { ...values, elapsed_ms: elapsed });
    if (!res.ok) {
      if (res.field) setError(res.field, { message: res.error });
      else setFormError(res.error);
      return;
    }
    setDone({ outcome: res.data.outcome, name: values.name, wedding_date: values.wedding_date });
    window.scrollTo({ top: 0 });
  }

  if (done) return <EnquiryDone studio={studio} {...done} />;

  return (
    <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="flex flex-col gap-5 [&_[data-slot=input]]:border-muted-foreground/40 [&_[data-slot=textarea]]:border-muted-foreground/40">
      <div>
        <h2 className="text-lg font-semibold">Tell us about your wedding</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          We&apos;ll reply on WhatsApp, usually within a day.
        </p>
      </div>

      <FormField label="Your name" htmlFor="name" required error={errors.name?.message}>
        <Input id="name" autoComplete="name" className={BIG} {...register("name")} aria-invalid={!!errors.name} />
      </FormField>

      <FormField label="WhatsApp number" htmlFor="phone" required error={errors.phone?.message}>
        <PhoneInput id="phone" className="border-muted-foreground/40 [&_input]:h-11 [&_input]:text-base sm:[&_input]:h-10 sm:[&_input]:text-sm" {...register("phone")} aria-invalid={!!errors.phone} />
      </FormField>

      <FormField label="Wedding date" htmlFor="wedding_date" error={errors.wedding_date?.message} hint="Main day, if you know it">
        <Input
          id="wedding_date"
          type="date"
          min={todayIST()}
          className={BIG}
          {...register("wedding_date")}
          aria-invalid={!!errors.wedding_date}
        />
      </FormField>

      <FormField label="City" htmlFor="city" error={errors.city?.message}>
        <Input id="city" autoComplete="address-level2" className={BIG} {...register("city")} />
      </FormField>

      <FormField label="Email" htmlFor="email" error={errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" inputMode="email" className={BIG} {...register("email")} aria-invalid={!!errors.email} />
      </FormField>

      <FormField label="Anything else?" htmlFor="message" error={errors.message?.message}>
        <Textarea
          id="message"
          rows={4}
          placeholder="Events (Haldi, Sangeet…), venues, what you're looking for"
          className="text-base sm:text-sm"
          {...register("message")}
        />
      </FormField>

      {/* Honeypot: off-screen (not display:none, which some bots skip), and `inert`: no focus, no clicks, not in the
          accessibility tree. Named hp_ref, not "company", so browser autofill never fills it for a real visitor. */}
      <div inert aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="hp_ref">Leave this empty</label>
        <input id="hp_ref" type="text" tabIndex={-1} autoComplete="off" {...register("hp_ref")} />
      </div>

      {formError && (
        <p role="alert" className="rounded-lg bg-status-red px-3 py-2 text-sm text-status-red-fg">
          {formError}
        </p>
      )}

      <Button type="submit" size="lg" className="h-12 text-base" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" />}
        Send enquiry
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Your details go only to {studio.name}.
      </p>
    </form>
  );
}
