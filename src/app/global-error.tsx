"use client";

import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans" });

/**
 * Last-resort page when the root layout itself fails. It replaces the layout, so it brings its own html, body and styles.
 * Friendly text and one button only: never the error, stack or digest.
 */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en" className={`h-full antialiased font-sans ${jakarta.variable}`}>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <main className="mx-auto flex min-h-svh w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-10">
          <div className="flex w-full flex-col items-center gap-3 rounded-card border bg-card px-6 py-8 text-center shadow-card">
            <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
            <p className="text-sm text-muted-foreground">It wasn&apos;t you. Please try again in a moment.</p>
            <button
              type="button"
              onClick={() => retry()}
              className="mt-2 inline-flex h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground"
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
