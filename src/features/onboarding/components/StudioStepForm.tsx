"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useEffect, useState, type ChangeEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/app/FormField";
import { PhoneInput } from "@/components/app/PhoneInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { slugify } from "@/lib/slug";
import { setStudioLogo } from "@/features/studio/actions";
import { LogoPicker } from "@/features/studio/components/LogoPicker";
import { uploadStudioLogo } from "@/features/studio/uploadLogo";
import { createStudio } from "../actions";
import { studioStepSchema, type StudioStepInput } from "../schemas";
import { useSlugAvailability } from "../useSlugAvailability";
import { SlugStatusText } from "./SlugStatusText";

export function StudioStepForm({
  appHost,
  onDone,
}: {
  appHost: string;
  onDone: (studioName: string) => void;
}) {
  const form = useForm<StudioStepInput>({
    resolver: zodResolver(studioStepSchema),
    defaultValues: { name: "", slug: "", whatsapp: "", city: "" },
  });
  const { register, handleSubmit, setValue, control, formState } = form;
  const { errors, isSubmitting } = formState;

  const [slugEdited, setSlugEdited] = useState(false);
  const [logo, setLogo] = useState<{ file: File; url: string } | null>(null);

  const slug = useWatch({ control, name: "slug" });
  const slugStatus = useSlugAvailability(slug);

  // free the blob: preview when replaced/unmounted
  useEffect(() => () => {
    if (logo) URL.revokeObjectURL(logo.url);
  }, [logo]);

  const nameField = register("name", {
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      if (!slugEdited) setValue("slug", slugify(e.target.value));
    },
  });
  const slugField = register("slug", {
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      setSlugEdited(true);
      const clean = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
      if (clean !== e.target.value) setValue("slug", clean);
    },
  });

  async function onSubmit(values: StudioStepInput) {
    if (slugStatus === "taken") return;
    const res = await createStudio(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    if (logo) {
      const upload = await uploadStudioLogo(res.data.studioId, logo.file);
      const saved = upload.ok ? await setStudioLogo({ path: upload.path }) : upload;
      if (!saved.ok) toast.warning(`Studio created, but the logo didn't upload. ${saved.error} You can add it in Settings.`);
    }
    onDone(values.name);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
      <FormField label="Studio name" htmlFor="name" required error={errors.name?.message}>
        <Input id="name" placeholder="Shutter Stories" autoComplete="organization" autoFocus {...nameField} aria-invalid={!!errors.name} />
      </FormField>

      <FormField
        label="Studio link"
        htmlFor="slug"
        error={errors.slug?.message}
        hint={<SlugStatusText status={slugStatus} />}
      >
        <div className="flex items-center rounded-md border border-input shadow-xs focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
          <span className="shrink-0 truncate pl-2.5 text-sm text-muted-foreground">{appHost}/e/</span>
          <input
            id="slug"
            className="h-9 min-w-0 flex-1 bg-transparent pr-2.5 text-sm outline-none"
            autoCapitalize="none"
            spellCheck={false}
            {...slugField}
            aria-invalid={!!errors.slug || slugStatus === "taken"}
          />
        </div>
      </FormField>

      <FormField
        label="WhatsApp number"
        htmlFor="whatsapp"
        required
        error={errors.whatsapp?.message}
        hint="Couples will message you on this number."
      >
        <PhoneInput id="whatsapp" {...register("whatsapp")} aria-invalid={!!errors.whatsapp} />
      </FormField>

      <FormField label="City" htmlFor="city" required error={errors.city?.message}>
        <Input id="city" placeholder="Mumbai" autoComplete="address-level2" {...register("city")} aria-invalid={!!errors.city} />
      </FormField>

      <FormField label="Logo (optional)">
        <LogoPicker
          previewUrl={logo?.url ?? null}
          disabled={isSubmitting}
          onSelect={(file) => setLogo({ file, url: URL.createObjectURL(file) })}
          onRemove={() => setLogo(null)}
        />
      </FormField>

      <Button type="submit" size="lg" disabled={isSubmitting || slugStatus === "taken"} className="mt-2">
        {isSubmitting && <Loader2 className="animate-spin" />}
        Create studio
      </Button>
    </form>
  );
}
