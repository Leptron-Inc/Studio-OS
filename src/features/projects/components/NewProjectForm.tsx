"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/app/FormField";
import { MoneyInput } from "@/components/app/MoneyInput";
import { OptionSelect } from "@/components/app/OptionSelect";
import { PhoneInput } from "@/components/app/PhoneInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { createProject } from "../actions";
import { PROJECT_TYPE_LABELS } from "../constants";
import { EMPTY_EVENT, newProjectSchema, type NewProjectInput } from "../schemas";
import { EventFields } from "./EventFields";

type ClientOption = { id: string; name: string; partner_name: string | null; phone: string | null };

const TYPE_OPTIONS = Object.entries(PROJECT_TYPE_LABELS).map(([value, label]) => ({ value, label }));

const DEFAULTS: NewProjectInput = {
  client_mode: "new",
  client_id: "",
  client_name: "",
  partner_name: "",
  phone: "",
  email: "",
  city: "",
  name: "",
  type: "wedding",
  total_amount: null,
  events: [],
};

/** Manual project without a quote. The project name follows the client's name until you edit it. */
export function NewProjectForm({ clients }: { clients: ClientOption[] }) {
  const router = useRouter();
  const { register, control, handleSubmit, setValue, getFieldState, formState } = useForm<NewProjectInput>({
    resolver: zodResolver(newProjectSchema),
    defaultValues: DEFAULTS,
  });
  const { errors, isSubmitting } = formState;
  const { fields, append, remove } = useFieldArray({ control, name: "events" });
  const mode = useWatch({ control, name: "client_mode" });
  const eventNames = useWatch({ control, name: "events" }) ?? [];

  const suggestName = (first: string | undefined) => {
    if (getFieldState("name").isDirty) return; // the user typed their own name
    const n = (first ?? "").trim().split(/\s+/)[0];
    setValue("name", n ? `${n} Wedding` : "", { shouldValidate: false });
  };
  const clientOptions = clients.map((c) => ({
    value: c.id,
    label: [[c.name, c.partner_name].filter(Boolean).join(" & "), c.phone ? formatPhone(c.phone) : null].filter(Boolean).join(" · "),
  }));

  async function onSubmit(values: NewProjectInput) {
    const res = await createProject(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Project created");
    router.push(`/app/projects/${res.data.id}`);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Client</CardTitle>
          <CardDescription>Who is this wedding for?</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {clients.length > 0 && (
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1" role="radiogroup" aria-label="Client">
              {(["new", "existing"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setValue("client_mode", m, { shouldValidate: false })}
                  className={cn(
                    "min-h-9 rounded-md text-sm font-medium transition-colors pointer-coarse:min-h-11",
                    mode === m ? "bg-background shadow-xs" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {m === "new" ? "New client" : "Existing client"}
                </button>
              ))}
            </div>
          )}

          {mode === "existing" ? (
            <FormField label="Client" htmlFor="np-client" required error={errors.client_id?.message}>
              <Controller
                control={control}
                name="client_id"
                render={({ field }) => (
                  <OptionSelect
                    id="np-client"
                    value={field.value || null}
                    onChange={(v) => {
                      field.onChange(v);
                      suggestName(clients.find((c) => c.id === v)?.name);
                    }}
                    options={clientOptions}
                    placeholder="Pick a client"
                    invalid={!!errors.client_id}
                  />
                )}
              />
            </FormField>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Name" htmlFor="np-cname" required error={errors.client_name?.message}>
                <Input
                  id="np-cname"
                  autoComplete="off"
                  {...register("client_name", { onChange: (e) => suggestName(e.target.value) })}
                  aria-invalid={!!errors.client_name}
                />
              </FormField>
              <FormField label="Partner's name" htmlFor="np-partner" error={errors.partner_name?.message}>
                <Input id="np-partner" autoComplete="off" {...register("partner_name")} />
              </FormField>
              <FormField label="WhatsApp number" htmlFor="np-phone" error={errors.phone?.message}>
                <PhoneInput id="np-phone" {...register("phone")} aria-invalid={!!errors.phone} />
              </FormField>
              <FormField label="Email" htmlFor="np-email" error={errors.email?.message}>
                <Input id="np-email" type="email" autoComplete="off" {...register("email")} aria-invalid={!!errors.email} />
              </FormField>
              <FormField label="City" htmlFor="np-city" error={errors.city?.message}>
                <Input id="np-city" {...register("city")} />
              </FormField>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Project</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <FormField label="Project name" htmlFor="np-name" required error={errors.name?.message} className="sm:col-span-2">
            <Input
              id="np-name"
              placeholder="e.g. Asha & Rohan Wedding"
              {...register("name")}
              aria-invalid={!!errors.name}
            />
          </FormField>
          <FormField label="Type" htmlFor="np-type">
            <Controller
              control={control}
              name="type"
              render={({ field }) => <OptionSelect id="np-type" value={field.value} onChange={field.onChange} options={TYPE_OPTIONS} />}
            />
          </FormField>
          <FormField label="Total amount" htmlFor="np-total" error={errors.total_amount?.message} hint="Including GST. You can set the payment schedule later.">
            <MoneyInput
              id="np-total"
              {...register("total_amount", { setValueAs: (v: string) => (v === "" || v === null ? null : Number(v)) })}
              aria-invalid={!!errors.total_amount}
            />
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Events</CardTitle>
          <CardDescription>Optional. You can add or change events later.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {fields.map((f, i) => (
            <div key={f.id} className="flex flex-col gap-3 rounded-xl border p-3 sm:p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Event {i + 1}</span>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove event ${i + 1}`} onClick={() => remove(i)}>
                  <Trash2 />
                </Button>
              </div>
              <EventFields
                idPrefix={`np-ev${i}`}
                field={(k) => register(`events.${i}.${k}`)}
                setName={(v) => setValue(`events.${i}.name`, v, { shouldValidate: true })}
                errors={errors.events?.[i]}
                name={eventNames[i]?.name ?? ""}
                withNotes={false}
              />
            </div>
          ))}
          <Button type="button" variant="outline" className="w-fit" onClick={() => append({ ...EMPTY_EVENT })} disabled={fields.length >= 30}>
            <Plus /> Add event
          </Button>
        </CardContent>
      </Card>

      <div className="sticky bottom-0 z-10 -mx-4 flex justify-end gap-2 border-t bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          Create project
        </Button>
      </div>
    </form>
  );
}
