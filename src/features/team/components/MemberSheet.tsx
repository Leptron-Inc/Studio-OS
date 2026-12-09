"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/app/FormField";
import { MoneyInput } from "@/components/app/MoneyInput";
import { OptionSelect } from "@/components/app/OptionSelect";
import { PhoneInput } from "@/components/app/PhoneInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { saveMember } from "../actions";
import { EMPTY_MEMBER, memberSchema, type MemberInput } from "../schemas";

const TYPE_OPTIONS = [
  { value: "in_house", label: "In-house" },
  { value: "freelancer", label: "Freelancer" },
];

/** Add (memberId null) or edit a team member. Full-width drawer on phones. */
export function MemberSheet({
  open,
  onOpenChange,
  memberId,
  defaults = EMPTY_MEMBER,
  roles,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  memberId: string | null;
  defaults?: MemberInput;
  roles: { id: string; name: string }[];
}) {
  const router = useRouter();
  const { register, control, handleSubmit, formState, reset } = useForm<MemberInput>({
    resolver: zodResolver(memberSchema),
    values: defaults,
  });
  const hasPhone = (useWatch({ control, name: "phone" }) ?? "").trim() !== "";
  const roleOptions = [{ value: "", label: "No default role" }, ...roles.map((r) => ({ value: r.id, label: r.name }))];

  async function onSubmit(values: MemberInput) {
    const res = await saveMember(memberId, values);
    if (!res.ok) return void toast.error(res.error);
    toast.success(memberId ? "Team member saved" : "Team member added");
    if (!memberId) reset(EMPTY_MEMBER);
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="data-[side=right]:w-full gap-0 p-0 data-[side=right]:sm:max-w-lg">
        <SheetHeader className="border-b p-4">
          <SheetTitle>{memberId ? "Edit team member" : "Add team member"}</SheetTitle>
          <SheetDescription>Day rate and phone are only visible to owners and managers.</SheetDescription>
        </SheetHeader>
        <form id="member-form" onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          <FormField label="Name" htmlFor="tm-name" required error={formState.errors.name?.message}>
            <Input id="tm-name" autoComplete="off" {...register("name")} aria-invalid={!!formState.errors.name} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Type" htmlFor="tm-type">
              <Controller
                control={control}
                name="member_type"
                render={({ field }) => (
                  <OptionSelect id="tm-type" value={field.value} onChange={field.onChange} options={TYPE_OPTIONS} />
                )}
              />
            </FormField>
            <FormField label="Default crew role" htmlFor="tm-role" hint="Freelancers are ranked per role.">
              <Controller
                control={control}
                name="default_crew_role_id"
                render={({ field }) => (
                  <OptionSelect id="tm-role" value={field.value} onChange={field.onChange} options={roleOptions} />
                )}
              />
            </FormField>
          </div>
          <FormField label="Role title" htmlFor="tm-title" error={formState.errors.role_title?.message} hint="e.g. Lead candid photographer">
            <Input id="tm-title" {...register("role_title")} />
          </FormField>
          <FormField label="Phone" htmlFor="tm-phone" error={formState.errors.phone?.message}>
            <PhoneInput id="tm-phone" {...register("phone")} aria-invalid={!!formState.errors.phone} />
          </FormField>
          <Controller
            control={control}
            name="show_phone_to_client"
            render={({ field }) => (
              <button
                type="button"
                aria-pressed={field.value && hasPhone}
                disabled={!hasPhone}
                onClick={() => field.onChange(!field.value)}
                className="flex min-h-11 items-center gap-2 rounded-lg border px-3 text-left text-sm disabled:opacity-50"
              >
                {field.value && hasPhone ? <Eye className="size-4 text-primary" /> : <EyeOff className="size-4 text-muted-foreground" />}
                <span>{field.value && hasPhone ? "Phone is shown to clients in their portal" : "Phone is hidden from clients"}</span>
              </button>
            )}
          />
          <FormField label="Day rate" htmlFor="tm-rate" error={formState.errors.day_rate?.message} hint="Used to suggest payouts. Never shown to crew or clients.">
            <MoneyInput
              id="tm-rate"
              {...register("day_rate", { setValueAs: (v: string) => (v === "" || v === null ? null : Number(v)) })}
              aria-invalid={!!formState.errors.day_rate}
            />
          </FormField>
        </form>
        <SheetFooter className="flex-row justify-end border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="member-form" disabled={formState.isSubmitting}>
            {formState.isSubmitting && <Loader2 className="animate-spin" />}
            {memberId ? "Save" : "Add member"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
