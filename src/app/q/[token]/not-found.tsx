import { SearchX } from "lucide-react";

export default function QuoteNotFound() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <div className="mb-2 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <SearchX className="size-6" />
      </div>
      <h1 className="font-serif text-2xl font-semibold">This quote link doesn&apos;t work</h1>
      <p className="text-sm text-muted-foreground">
        Please check the link with your studio. It may have a typo, or the quote may not be ready yet.
      </p>
    </main>
  );
}
