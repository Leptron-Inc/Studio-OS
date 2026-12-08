"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { analyzeCsv, confirmImport, previewImport, type Analysis, type Preview } from "../actions";
import { FIELD_LABELS, IMPORT_FIELDS, mappingProblem, type ImportField, type Mapping } from "../fields";
import { MAX_BYTES } from "../limits";

type Step = { name: "upload" } | { name: "map"; analysis: Analysis } | { name: "preview"; analysis: Analysis; preview: Preview } | { name: "done"; imported: number; skipped: number };

const selectClass = "h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function ImportWizard() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>({ name: "upload" });
  const [csvText, setCsvText] = useState("");
  const [filename, setFilename] = useState("");
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [pending, start] = useTransition();

  function reset() {
    setStep({ name: "upload" });
    setCsvText("");
    setFilename("");
    setMapping(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_BYTES) return void toast.error("That file is too big (2 MB is the limit).");
    const text = await file.text();
    start(async () => {
      const res = await analyzeCsv({ csvText: text });
      if (!res.ok) return void toast.error(res.error);
      setCsvText(text);
      setFilename(file.name);
      setMapping(res.data.mapping);
      setStep({ name: "map", analysis: res.data });
    });
  }

  function runPreview(analysis: Analysis) {
    if (!mapping) return;
    const problem = mappingProblem(mapping);
    if (problem) return void toast.error(problem);
    start(async () => {
      const res = await previewImport({ csvText, mapping });
      if (!res.ok) return void toast.error(res.error);
      setStep({ name: "preview", analysis, preview: res.data });
    });
  }

  function runConfirm() {
    if (!mapping) return;
    start(async () => {
      const res = await confirmImport({ csvText, mapping, filename });
      if (!res.ok) return void toast.error(res.error);
      toast.success(`${res.data.imported} enquiries imported.`);
      setStep({ name: "done", imported: res.data.imported, skipped: res.data.skipped });
      router.refresh();
    });
  }

  if (step.name === "upload") {
    return (
      <section className="flex flex-col gap-3 rounded-xl bg-card p-5">
        <h2 className="text-base font-medium">1. Choose a CSV file</h2>
        <p className="text-sm text-muted-foreground">
          One enquiry per row, with a header row. Up to 1,000 rows, 25 columns and 2 MB. Export from Excel or Google Sheets as CSV.
          Each row needs a name and a phone number or an email.
        </p>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          aria-label="CSV file"
          disabled={pending}
          onChange={(e) => void onFile(e.target.files?.[0])}
          className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm file:font-medium"
        />
        {pending && <p className="text-sm text-muted-foreground">Reading the file…</p>}
      </section>
    );
  }

  if (step.name === "map" && mapping) {
    const { analysis } = step;
    const problem = mappingProblem(mapping);
    return (
      <section className="flex flex-col gap-4 rounded-xl bg-card p-5">
        <div>
          <h2 className="text-base font-medium">2. Match the columns</h2>
          <p className="text-sm text-muted-foreground">{filename} · {analysis.rowCount} rows. We guessed; change anything that&apos;s wrong.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {IMPORT_FIELDS.map((f: ImportField) => (
            <label key={f} className="flex flex-col gap-1 text-sm font-medium">
              {FIELD_LABELS[f]}
              <select
                className={selectClass}
                value={mapping[f] ?? ""}
                onChange={(e) => setMapping({ ...mapping, [f]: e.target.value === "" ? null : Number(e.target.value) })}
              >
                <option value="">Don&apos;t import</option>
                {analysis.headers.map((h, i) => (
                  <option key={i} value={i}>{h || `Column ${i + 1}`}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        {problem && <p className="text-sm text-destructive">{problem}</p>}
        <div className="flex gap-2">
          <Button onClick={() => runPreview(analysis)} disabled={pending || !!problem}>{pending ? "Checking…" : "Check the file"}</Button>
          <Button variant="outline" onClick={reset} disabled={pending}>Choose another file</Button>
        </div>
      </section>
    );
  }

  if (step.name === "preview") {
    const { preview: p, analysis } = step;
    return (
      <section className="flex flex-col gap-4 rounded-xl bg-card p-5">
        <div>
          <h2 className="text-base font-medium">3. Check, then import</h2>
          <p className="text-sm text-muted-foreground">Nothing is saved until you press Import.</p>
        </div>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Will import" value={p.willImport} />
          <Stat label="Duplicates skipped" value={p.duplicateCount} />
          <Stat label="Rows with problems" value={p.errorCount} />
          <Stat label="Blank rows" value={p.blank} />
        </dl>
        {p.sample.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-muted-foreground">
                <tr><th className="py-1 pr-3 font-medium">Row</th><th className="pr-3 font-medium">Name</th><th className="pr-3 font-medium">Phone</th><th className="pr-3 font-medium">Email</th><th className="pr-3 font-medium">City</th><th className="font-medium">Wedding</th></tr>
              </thead>
              <tbody>
                {p.sample.map((r) => (
                  <tr key={r.row}><td className="py-1 pr-3">{r.row}</td><td className="pr-3">{r.name}</td><td className="pr-3">{r.phone ?? ""}</td><td className="pr-3">{r.email ?? ""}</td><td className="pr-3">{r.city ?? ""}</td><td>{r.wedding_date ?? ""}</td></tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-xs text-muted-foreground">First {p.sample.length} of {p.willImport}.</p>
          </div>
        )}
        {p.errorCount > 0 && (
          <Problems title={`${p.errorCount} ${p.errorCount === 1 ? "row has a problem and will be" : "rows have problems and will be"} left out`} items={p.errors.map((e) => `Row ${e.row}${e.name ? ` (${e.name})` : ""}: ${e.errors.join("; ")}`)} more={p.errorCount - p.errors.length} />
        )}
        {p.duplicateCount > 0 && (
          <Problems title={`${p.duplicateCount} ${p.duplicateCount === 1 ? "duplicate" : "duplicates"} will be skipped`} items={p.duplicates.map((d) => `Row ${d.row}: ${d.reason}`)} more={p.duplicateCount - p.duplicates.length} />
        )}
        {p.flaggedCount > 0 && (
          <Problems title={`${p.flaggedCount} ${p.flaggedCount === 1 ? "cell starts" : "cells start"} with = + - or @ and will be saved as plain text`} items={p.flagged.map((f) => `Row ${f.row} (${f.name}): ${f.fields.join(", ")}`)} more={p.flaggedCount - p.flagged.length} />
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={runConfirm} disabled={pending || p.willImport === 0}>{pending ? "Importing…" : `Import ${p.willImport} enquiries`}</Button>
          <Button variant="outline" onClick={() => setStep({ name: "map", analysis })} disabled={pending}>Back</Button>
          <Button variant="ghost" onClick={reset} disabled={pending}>Cancel</Button>
        </div>
      </section>
    );
  }

  if (step.name === "done") {
    return (
      <section className="flex flex-col gap-3 rounded-xl bg-card p-5">
        <h2 className="text-base font-medium">Done</h2>
        <p className="text-sm">{step.imported} enquiries imported{step.skipped > 0 ? `, ${step.skipped} duplicates skipped` : ""}. You can undo this below for 7 days.</p>
        <div className="flex gap-2">
          <Button render={<Link href="/app/enquiries" />} nativeButton={false}>See enquiries</Button>
          <Button variant="outline" onClick={reset}>Import another file</Button>
        </div>
      </section>
    );
  }
  return null;
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-secondary p-3">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-xl font-medium">{value}</dd>
    </div>
  );
}

function Problems({ title, items, more }: { title: string; items: string[]; more: number }) {
  return (
    <div className="rounded-lg bg-status-amber p-3 text-sm text-status-amber-fg">
      <p className="font-medium">{title}</p>
      <ul className="mt-1.5 flex max-h-40 flex-col gap-1 overflow-y-auto">
        {items.map((t, i) => <li key={i}>{t}</li>)}
      </ul>
      {more > 0 && <p className="mt-1">and {more} more.</p>}
    </div>
  );
}
