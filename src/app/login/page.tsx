import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandMark } from "@/components/app/BrandMark";
import { GoogleSignInButton } from "@/features/auth/components/GoogleSignInButton";

export const metadata: Metadata = { title: "Sign in" };

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="flex min-h-svh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-card border bg-card p-6 text-center shadow-card sm:p-8">
        <BrandMark className="mx-auto mb-6 size-12" />
        <h1 className="text-2xl font-medium tracking-tight">Welcome to Studio OS</h1>
        <p className="mt-2 mb-8 text-sm text-muted-foreground">
          Run every wedding, from first enquiry to final payment.
        </p>
        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-status-red px-3 py-2 text-sm text-status-red-fg">
            Sign-in failed. Please try again.
          </p>
        )}
        <GoogleSignInButton />
      </div>
    </main>
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
