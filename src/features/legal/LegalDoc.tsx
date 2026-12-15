import type { ReactNode } from "react";
import { BrandMark } from "@/components/app/BrandMark";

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
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-8 sm:py-12">
      <a href="/login" className="flex min-h-11 w-fit items-center gap-2.5 text-sm font-semibold">
        <BrandMark className="size-7" />
        Studio OS
      </a>
      <article className="flex flex-col gap-6 rounded-card border bg-card px-5 py-7 shadow-card sm:px-8 sm:py-9">
        <header className="flex flex-col gap-1.5 border-b pb-5">
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">Last updated: {LEGAL.updated}</p>
        </header>
        <div className="flex flex-col gap-6 text-[15px] leading-relaxed [&_h2]:mt-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-tight [&_ul]:ml-5 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1.5 [&_li::marker]:text-muted-foreground">
          {children}
        </div>
      </article>
    </main>
  );
}
