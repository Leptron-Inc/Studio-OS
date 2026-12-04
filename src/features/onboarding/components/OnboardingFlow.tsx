"use client";

import { useState } from "react";
import { StudioStepForm } from "./StudioStepForm";
import { SurveyStepForm } from "./SurveyStepForm";

export function OnboardingFlow({
  initialStep,
  studioName,
  appHost,
}: {
  initialStep: 1 | 2;
  studioName: string | null;
  appHost: string;
}) {
  const [step, setStep] = useState(initialStep);
  const [name, setName] = useState(studioName);

  return (
    <div className="w-full">
      <p className="mb-2 text-xs font-medium text-muted-foreground">Step {step} of 2</p>
      <div className="mb-6 flex gap-1.5" aria-hidden>
        <span className="h-1 flex-1 rounded-full bg-primary" />
        <span className={`h-1 flex-1 rounded-full ${step === 2 ? "bg-primary" : "bg-muted"}`} />
      </div>

      {step === 1 ? (
        <>
          <h1 className="text-2xl font-semibold tracking-tight">Your studio</h1>
          <p className="mt-1 mb-6 text-sm text-muted-foreground">
            Takes a minute. You can change everything later in Settings.
          </p>
          <StudioStepForm
            appHost={appHost}
            onDone={(studio) => {
              setName(studio);
              setStep(2);
              window.scrollTo({ top: 0 });
            }}
          />
        </>
      ) : (
        <>
          <h1 className="text-2xl font-semibold tracking-tight">
            {name ? `${name} is ready` : "Your studio is ready"}
          </h1>
          <p className="mt-1 mb-6 text-sm text-muted-foreground">
            Three quick questions so we can help you better. Optional.
          </p>
          <SurveyStepForm />
        </>
      )}
    </div>
  );
}
