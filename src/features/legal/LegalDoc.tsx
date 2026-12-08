import type { ReactNode } from "react";

/** Fill these in before launch. They render as visible [brackets] on purpose so nothing ships half-written. */
export const LEGAL = {
  company: "[Leptron legal entity name]",
  email: "[contact email]",
  address: "[registered address]",
  updated: "[date last updated]",
  jurisdiction: "[governing law and courts]",
};

export function LegalDoc({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10 sm:py-14">
      <a href="/login" className="text-sm font-medium text-primary hover:underline">← Studio OS</a>
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">Last updated: {LEGAL.updated}</p>
      </header>
      <div className="flex flex-col gap-6 text-[15px] leading-relaxed [&_h2]:mt-2 [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:ml-5 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1.5">
        {children}
      </div>
    </main>
  );
}
