"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { OptionSelect } from "@/components/app/OptionSelect";
import { ScrollRow } from "@/components/app/ScrollRow";
import { Input } from "@/components/ui/input";
import { DELIVERABLE_STATUSES, DELIVERABLE_STATUS_LABELS, UNASSIGNED } from "../constants";

const ALL = "all";
type Named = { id: string; name: string };

/** Search and filters, kept in the URL so the list is server-rendered and shareable. */
export function DeliverablesFilters({
  members, projects, types, projectTab = false,
}: {
  members: Named[];
  projects: Named[];
  types: Named[];
  /** On a project's tab the project and scope filters make no sense. */
  projectTab?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, start] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === "" || v === ALL) next.delete(k);
      else next.set(k, v);
    }
    next.delete("page");
    const qs = next.toString();
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  const current = params.get("q") ?? "";
  useEffect(() => {
    if (q.trim() === current) return;
    const t = setTimeout(() => update({ q: q.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- update reads the latest params
  }, [q]);

  const opts = (label: string, list: Named[], extra: { value: string; label: string }[] = []) => [
    { value: ALL, label },
    ...extra,
    ...list.map((x) => ({ value: x.id, label: x.name })),
  ];

  return (
    <ScrollRow className="mb-4">
      <div className="relative w-36">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search deliverables" className="pl-8" />
      </div>
        <OptionSelect
          value={params.get("status") ?? ALL}
          onChange={(v) => update({ status: v })}
          options={[{ value: ALL, label: "All statuses" }, ...DELIVERABLE_STATUSES.map((s) => ({ value: s, label: DELIVERABLE_STATUS_LABELS[s] }))]}
          className="w-32"
          alignItemWithTrigger={false}
        />
        <OptionSelect
          value={params.get("assignee") ?? ALL}
          onChange={(v) => update({ assignee: v })}
          options={opts("Everyone", members, [{ value: UNASSIGNED, label: "Unassigned" }])}
          className="w-28"
          alignItemWithTrigger={false}
        />
        {!projectTab && (
          <OptionSelect value={params.get("project") ?? ALL} onChange={(v) => update({ project: v })} options={opts("All projects", projects)} className="w-36" alignItemWithTrigger={false} />
        )}
        <OptionSelect value={params.get("type") ?? ALL} onChange={(v) => update({ type: v })} options={opts("All types", types)} className="w-28" alignItemWithTrigger={false} />
        {!projectTab && (
          <OptionSelect
            value={params.get("scope") ?? "active"}
            onChange={(v) => update({ scope: v === "active" ? null : v })}
            options={[
              { value: "active", label: "Active projects" },
              { value: "completed", label: "+ Completed projects" },
              { value: "all", label: "All incl. archived & cancelled" },
            ]}
            className="w-44"
            alignItemWithTrigger={false}
          />
        )}
        <OptionSelect
          value={params.get("overdue") === "1" ? "overdue" : params.get("sort") === "added" ? "added" : "due"}
          onChange={(v) => update({ sort: v === "added" ? "added" : null, overdue: v === "overdue" ? "1" : null })}
          options={[
            { value: "due", label: "Sort: due date" },
            { value: "added", label: "Sort: date added" },
            { value: "overdue", label: "Overdue only" },
          ]}
          className="w-36"
          alignItemWithTrigger={false}
        />
    </ScrollRow>
  );
}
