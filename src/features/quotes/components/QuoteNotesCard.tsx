"use client";

import Link from "next/link";
import { useFormContext } from "react-hook-form";
import { FormField } from "@/components/app/FormField";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { QuoteFormValues } from "../schemas";

export function QuoteNotesCard() {
  const { register, formState } = useFormContext<QuoteFormValues>();
  const { errors } = formState;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Notes &amp; terms</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <FormField label="Notes for the couple" htmlFor="q-notes" error={errors.notes?.message} hint="Optional. Shown on the quote.">
          <Textarea id="q-notes" rows={3} {...register("notes")} />
        </FormField>
        <FormField
          label="Terms"
          htmlFor="q-terms"
          error={errors.terms?.message}
          hint={
            <>
              Copied from your{" "}
              <Link href="/app/settings/studio" className="underline">
                default terms
              </Link>{" "}
              when the quote was created. Changes here apply to this quote only.
            </>
          }
        >
          <Textarea id="q-terms" rows={6} {...register("terms")} />
        </FormField>
      </CardContent>
    </Card>
  );
}
