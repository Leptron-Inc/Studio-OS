"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/app/StatusBadge";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { submitPortalRequest } from "../actions";
import { REQUEST_CATEGORIES, REQUEST_CATEGORY_LABELS, REQUEST_MAX, requestFormSchema, type Portal, type RequestFormValues } from "../schemas";

/** The client's earlier requests and the "Ask for a change" form. */
export function RequestsCard({ token, studioName, requests }: { token: string; studioName: string; requests: Portal["requests"] }) {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, control, reset, formState } = useForm<RequestFormValues>({
    resolver: zodResolver(requestFormSchema),
    defaultValues: { category: "photos", description: "", hp_ref: "" },
  });
  const left = REQUEST_MAX - (useWatch({ control, name: "description" })?.length ?? 0);

  async function onSubmit(v: RequestFormValues) {
    setError(null);
    const res = await submitPortalRequest(token, v);
    if (!res.ok) return setError(res.error);
    setSent(true);
    reset({ category: v.category, description: "", hp_ref: "" });
  }

  return (
    <section className="flex flex-col gap-3 break-inside-avoid rounded-card border bg-card p-5 shadow-card" aria-labelledby="requests-h">
      <h2 id="requests-h" className="font-serif text-xl font-semibold">Ask for a change</h2>
      {requests.length > 0 && (
        <ul className="divide-y" data-testid="portal-requests">
          {requests.map((r, i) => (
            <li key={i} className="flex items-start gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{REQUEST_CATEGORY_LABELS[r.category as keyof typeof REQUEST_CATEGORY_LABELS] ?? "Something else"}</p>
                <p className="text-sm break-words text-muted-foreground">{r.description}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(r.created_at)}</p>
              </div>
              <StatusBadge status={r.status} label={r.status === "pending" ? "Sent" : undefined} />
            </li>
          ))}
        </ul>
      )}
      {sent && (
        <p role="status" className="flex items-start gap-2 rounded-subcard bg-status-green px-4 py-3 text-sm text-status-green-fg" data-testid="portal-request-sent">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> Sent to {studioName}. They&apos;ll get back to you.
        </p>
      )}
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="flex flex-col gap-3">
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">What is this about?</legend>
          {REQUEST_CATEGORIES.map((c) => (
            <label key={c} className="cursor-pointer">
              <input type="radio" value={c} className="peer sr-only" {...register("category")} />
              <span className={cn("inline-flex min-h-11 items-center rounded-pill border border-muted-foreground/40 bg-white px-4 text-sm", "peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:font-medium peer-focus-visible:ring-2 peer-focus-visible:ring-ring")}>
                {REQUEST_CATEGORY_LABELS[c]}
              </span>
            </label>
          ))}
        </fieldset>
        <label className="flex flex-col gap-1 text-sm font-medium" htmlFor="portal-description">
          What would you like?
          <textarea
            id="portal-description"
            rows={4}
            maxLength={REQUEST_MAX}
            placeholder="e.g. Please add more photos of the haldi"
            aria-invalid={!!formState.errors.description}
            className="w-full rounded-lg border border-muted-foreground/40 bg-white px-3 py-2 text-base font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring"
            {...register("description")}
          />
          <span className="flex justify-between text-xs font-normal text-muted-foreground">
            <span className="text-destructive">{formState.errors.description?.message}</span>
            <span>{left} left</span>
          </span>
        </label>
        {/* Honeypot: off-screen and `inert` (no focus, no clicks, not in the accessibility tree). Named hp_ref, not
            "company", so browser autofill never fills it for a real visitor. See lib/honeypot.ts. */}
        <div inert aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label htmlFor="portal-hp-ref">Leave this empty</label>
          <input id="portal-hp-ref" type="text" tabIndex={-1} autoComplete="off" {...register("hp_ref")} />
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" size="lg" className="h-12" disabled={formState.isSubmitting}>
          {formState.isSubmitting && <Loader2 className="animate-spin" />}
          Send to {studioName}
        </Button>
      </form>
    </section>
  );
}
