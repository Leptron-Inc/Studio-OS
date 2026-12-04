import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { signOut } from "@/features/auth/actions";
import { OnboardingFlow } from "@/features/onboarding/components/OnboardingFlow";
import { createClient } from "@/lib/supabase/server";
import { appHost } from "@/lib/slug";

export const metadata: Metadata = { title: "Set up your studio" };

async function OnboardingContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership } = await supabase
    .from("studio_members")
    .select("studios(name, onboarding_completed)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  const studio = membership?.studios;

  // Studio created and survey done (or skipped): nothing left to do here.
  if (studio?.onboarding_completed) redirect("/app");

  return (
    <>
      <OnboardingFlow
        initialStep={studio ? 2 : 1}
        studioName={studio?.name ?? null}
        appHost={appHost()}
      />
      <form action={signOut} className="mt-10 text-center">
        <p className="text-xs text-muted-foreground">
          Signed in as {user.email}.{" "}
          <Button type="submit" variant="link" size="xs" className="h-auto p-0 text-xs">
            Sign out
          </Button>
        </p>
      </form>
    </>
  );
}

export default function OnboardingPage() {
  return (
    <main className="flex min-h-svh justify-center px-4 py-10 sm:items-center">
      <div className="w-full max-w-md">
        <Suspense
          fallback={
            <div className="space-y-4">
              <Skeleton className="h-8 w-40" />
              <Skeleton className="h-64 w-full" />
            </div>
          }
        >
          <OnboardingContent />
        </Suspense>
      </div>
    </main>
  );
}
