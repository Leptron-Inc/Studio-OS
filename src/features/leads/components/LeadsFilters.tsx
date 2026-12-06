"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LEAD_SOURCE_LABELS, LEAD_SOURCES, LEAD_STATUS_LABELS, LEAD_STATUSES } from "../constants";

const ALL = "all";
const STATUS_OPTIONS = [{ value: ALL, label: "All statuses" }, ...LEAD_STATUSES.map((s) => ({ value: s, label: LEAD_STATUS_LABELS[s] }))];
const SOURCE_OPTIONS = [{ value: ALL, label: "All sources" }, ...LEAD_SOURCES.map((s) => ({ value: s, label: LEAD_SOURCE_LABELS[s] }))];

/** Search + filters, kept in the URL so the list is server-rendered and links are shareable. */
export function LeadsFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, startTransition] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === "" || v === ALL) next.delete(k);
      else next.set(k, v);
    }
    next.delete("page"); // any filter change starts from page 1
    next.delete("lead");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  // Debounced search
  const current = params.get("q") ?? "";
  useEffect(() => {
    if (q.trim() === current) return;
    const t = setTimeout(() => update({ q: q.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- update reads the latest params
  }, [q]);

  const active = ["q", "status", "source", "from", "to"].some((k) => params.get(k));

  return (
    <div className="mb-4 flex flex-col gap-2 xl:flex-row xl:items-center">
      <div className="relative xl:max-w-xs xl:flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, phone, city"
          aria-label="Search enquiries"
          className="pl-8"
        />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <OptionSelect
          value={params.get("status") ?? ALL}
          onChange={(v) => update({ status: v })}
          options={STATUS_OPTIONS}
          className="sm:w-36"
        />
        <OptionSelect
          value={params.get("source") ?? ALL}
          onChange={(v) => update({ source: v })}
          options={SOURCE_OPTIONS}
          className="sm:w-40"
        />
        <label className="flex flex-col gap-1 text-xs text-muted-foreground sm:flex-row sm:items-center sm:gap-1.5">
          <span className="shrink-0">From</span>
          <Input
            type="date"
            value={params.get("from") ?? ""}
            max={params.get("to") ?? undefined}
            onChange={(e) => update({ from: e.target.value })}
            aria-label="Received from"
            className="sm:w-36"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground sm:flex-row sm:items-center sm:gap-1.5">
          <span className="shrink-0">To</span>
          <Input
            type="date"
            value={params.get("to") ?? ""}
            min={params.get("from") ?? undefined}
            onChange={(e) => update({ to: e.target.value })}
            aria-label="Received to"
            className="sm:w-36"
          />
        </label>
        {active && (
          <Button
            variant="ghost"
            size="sm"
            className="col-span-2 justify-self-start"
            onClick={() => {
              setQ("");
              update({ q: null, status: null, source: null, from: null, to: null });
            }}
          >
            <X /> Clear
          </Button>
        )}
      </div>
    </div>
  );
}
