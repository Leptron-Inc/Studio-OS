/** Shown by public pages (/e, /q) when a visitor is over a rate limit. Never looks like "not found". */
export function RateLimitedNotice() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="font-serif text-2xl font-semibold">Please try again in a few minutes</h1>
      <p className="text-sm text-muted-foreground">This page has been opened a lot in a short time.</p>
    </main>
  );
}
