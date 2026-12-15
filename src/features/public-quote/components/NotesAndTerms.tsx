import { ChevronDown } from "lucide-react";

/** The studio's note to the couple, and the terms (collapsed). */
export function NotesAndTerms({ studioName, notes, terms }: { studioName: string; notes: string | null; terms: string | null }) {
  if (!notes && !terms) return null;

  return (
    <section className="flex flex-col gap-4">
      {notes && (
        <div className="rounded-card border bg-card px-5 py-4 shadow-card">
          <p className="text-sm font-medium text-muted-foreground">A note from {studioName}</p>
          <p className="mt-1.5 text-sm whitespace-pre-line">{notes}</p>
        </div>
      )}
      {terms && (
        <details className="group rounded-card border bg-card shadow-card">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 font-medium [&::-webkit-details-marker]:hidden">
            Terms &amp; conditions
            <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
          </summary>
          <p className="border-t px-5 py-4 text-sm whitespace-pre-line text-muted-foreground">{terms}</p>
        </details>
      )}
    </section>
  );
}
