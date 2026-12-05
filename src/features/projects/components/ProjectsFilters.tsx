"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Input } from "@/components/ui/input";
import { PROJECT_SORTS, SORT_LABELS } from "../constants";

const SORT_OPTIONS = PROJECT_SORTS.map((s) => ({ value: s, label: SORT_LABELS[s] }));

/** Search (debounced) + sort, kept in the URL so the list is shareable and survives refresh. */
export function ProjectsFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  useEffect(() => {
    if (q === (params.get("q") ?? "")) return;
    const t = setTimeout(() => update({ q }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- update reads the latest params
  }, [q]);

  return (
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="relative sm:max-w-xs sm:flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search couple, phone, city"
          aria-label="Search projects"
          className="pl-8"
        />
      </div>
      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="shrink-0">Sort by</span>
        <OptionSelect
          value={params.get("sort") ?? "added"}
          onChange={(v) => update({ sort: v === "added" ? "" : v })}
          options={SORT_OPTIONS}
          className="sm:w-44"
        />
      </label>
    </div>
  );
}
