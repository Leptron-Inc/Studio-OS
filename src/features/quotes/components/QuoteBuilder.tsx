"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { saveQuoteDraft } from "../actions";
import { totalsInput } from "../lines";
import type { QuoteBuilderData } from "../queries";
import { quoteFormSchema, type QuoteFormValues } from "../schemas";
import { computeQuoteTotals } from "../totals";
import { PaymentPlanPreview } from "./PaymentPlanPreview";
import { QuoteActionBar } from "./QuoteActionBar";
import { QuoteDeliverablesCard } from "./QuoteDeliverablesCard";
import { QuoteDetailsCard } from "./QuoteDetailsCard";
import { QuoteEventsCard } from "./QuoteEventsCard";
import { QuoteNotesCard } from "./QuoteNotesCard";
import { QuoteNotices } from "./QuoteNotices";
import { QuoteServicesCard } from "./QuoteServicesCard";
import { QuoteTotalsCard } from "./QuoteTotalsCard";

export function QuoteBuilder({
  data,
  today,
  whatsappUrl,
}: {
  data: QuoteBuilderData;
  today: string;
  /** Prefilled WhatsApp for an already-sent quote (Share again). */
  whatsappUrl: string | null;
}) {
  const router = useRouter();
  const form = useForm<QuoteFormValues>({ resolver: zodResolver(quoteFormSchema), defaultValues: data.values });
  const { control, handleSubmit, reset, formState } = form;
  const [busy, setBusy] = useState(false);
  const locked = data.quote.status === "accepted";

  // Live totals with the same function the server uses before saving.
  const values = useWatch({ control }) as QuoteFormValues;
  const totals = computeQuoteTotals(totalsInput(values));

  async function onSave(v: QuoteFormValues) {
    setBusy(true);
    const res = await saveQuoteDraft(data.quote.id, v);
    setBusy(false);
    if (!res.ok) return void toast.error(res.error);
    reset(v);
    toast.success("Quote saved");
    router.refresh();
  }

  return (
    <FormProvider {...form}>
      <form
        onSubmit={handleSubmit(onSave, () => toast.error("Check the highlighted fields"))}
        noValidate
        className="flex flex-col gap-6"
      >
        <QuoteNotices quote={data.quote} liveTotal={totals.ok ? totals.totals.total : null} today={today} />

        <fieldset disabled={locked} className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <div className="flex min-w-0 flex-col gap-6">
            <QuoteDetailsCard packages={data.packages} catalog={data.catalog} />
            <QuoteEventsCard roles={data.catalog.roles} />
            <QuoteServicesCard services={data.catalog.services} />
            <QuoteDeliverablesCard deliverables={data.catalog.deliverables} />
            <QuoteNotesCard />
          </div>
          <div className="flex flex-col gap-6 lg:sticky lg:top-6">
            <QuoteTotalsCard totals={totals} />
            <PaymentPlanPreview
              total={totals.ok ? totals.totals.total : 0}
              split={data.split}
              eventDates={(values.events ?? []).map((e) => e?.date)}
              today={today}
            />
          </div>
        </fieldset>

        <QuoteActionBar
          quote={data.quote}
          dirty={formState.isDirty}
          saving={busy || formState.isSubmitting}
          total={totals.ok ? totals.totals.total : null}
          whatsappUrl={whatsappUrl}
          leadHasPhone={!!data.lead?.phone}
        />
      </form>
    </FormProvider>
  );
}
