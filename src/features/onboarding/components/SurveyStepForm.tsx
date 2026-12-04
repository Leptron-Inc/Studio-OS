"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { completeOnboarding } from "../actions";
import { HEARD_FROM, TEAM_SIZES, WEDDINGS_PER_YEAR, type SurveyInput } from "../schemas";

function ChoiceGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly T[];
  value: T | undefined;
  onChange: (v: T | undefined) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={value === o}
            onClick={() => onChange(value === o ? undefined : o)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
              value === o
                ? "border-primary bg-primary/10 font-medium text-primary"
                : "hover:bg-muted",
            )}
          >
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function SurveyStepForm() {
  const router = useRouter();
  const [answers, setAnswers] = useState<SurveyInput>({});
  const [pending, startTransition] = useTransition();
  const [skipping, setSkipping] = useState(false);

  function finish(input: SurveyInput, skip: boolean) {
    setSkipping(skip);
    startTransition(async () => {
      const res = await completeOnboarding(input);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      router.push("/app");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <ChoiceGroup
        label="How big is your team?"
        options={TEAM_SIZES}
        value={answers.team_size}
        onChange={(v) => setAnswers((a) => ({ ...a, team_size: v }))}
      />
      <ChoiceGroup
        label="Weddings per year"
        options={WEDDINGS_PER_YEAR}
        value={answers.weddings_per_year}
        onChange={(v) => setAnswers((a) => ({ ...a, weddings_per_year: v }))}
      />
      <ChoiceGroup
        label="How did you hear about us?"
        options={HEARD_FROM}
        value={answers.heard_from}
        onChange={(v) => setAnswers((a) => ({ ...a, heard_from: v }))}
      />
      <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" size="lg" disabled={pending} onClick={() => finish({}, true)}>
          {pending && skipping && <Loader2 className="animate-spin" />}
          Skip
        </Button>
        <Button size="lg" disabled={pending} onClick={() => finish(answers, false)}>
          {pending && !skipping && <Loader2 className="animate-spin" />}
          Go to my dashboard
        </Button>
      </div>
    </div>
  );
}
