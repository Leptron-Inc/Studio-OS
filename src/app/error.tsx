"use client";

import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Something broke while rendering a page. Friendly text and one button: the error, its stack and its digest are never shown
 * (the digest is for server logs only).
 */
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-10">
      <div className="flex w-full flex-col items-center gap-3 rounded-card border bg-card px-6 py-8 text-center shadow-card">
        <span aria-hidden className="flex size-11 items-center justify-center rounded-full border bg-subcard text-foreground">
          <TriangleAlert className="size-5" />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
        <p className="text-sm text-muted-foreground">It wasn&apos;t you. Please try again in a moment.</p>
        <Button className="mt-2" onClick={() => retry()}>
          Try again
        </Button>
      </div>
    </main>
  );
}
