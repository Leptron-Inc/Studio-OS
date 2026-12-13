"use client";

import { Check, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { assignRequest, resolveRequest } from "../actions";
import { REQUEST_CATEGORY_LABELS, REQUEST_SOURCE_LABELS, type RequestCategory } from "../constants";
import type { RequestRow as Row } from "../queries";

const NONE = "none";
export type Person = { id: string; name: string; active: boolean };

export const REQUEST_GRID = "xl:grid xl:grid-cols-[minmax(0,1.1fr)_6rem_minmax(0,2fr)_5.5rem_10rem_6.5rem_7.5rem] xl:items-center xl:gap-3";
export const REQUEST_GRID_SOLO = "xl:grid xl:grid-cols-[6rem_minmax(0,2fr)_5.5rem_10rem_6.5rem_7.5rem] xl:items-center xl:gap-3";

/** One client request: a card on phones, a table row from 1280px. */
export function RequestRow({ row, people, canManage, showProject }: { row: Row; people: Person[]; canManage: boolean; showProject: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [assignee, setAssignee] = useState(row.assigned_to ?? NONE);
  const [seen, setSeen] = useState(row.assigned_to);
  if (row.assigned_to !== seen) {
    setSeen(row.assigned_to);
    setAssignee(row.assigned_to ?? NONE);
  }
  const done = row.status === "done";
  const personName = people.find((p) => p.id === row.assigned_to)?.name;

  function resolve(next: boolean) {
    start(async () => {
      const res = await resolveRequest(row.id, next);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(next ? "Marked done" : "Reopened");
      router.refresh();
    });
  }

  return (
    <li className={cn("flex flex-wrap items-center gap-x-2 gap-y-2 p-3 xl:py-3", showProject ? REQUEST_GRID : REQUEST_GRID_SOLO)} data-testid="request-row">
      {showProject && (
        <div className="min-w-0 basis-full xl:basis-auto">
          <Link href={`/app/projects/${row.project_id}/requests`} className="block text-sm leading-tight font-medium hover:underline">
            {row.project_name}
          </Link>
        </div>
      )}
      <div className="order-1 xl:order-none">
        <span className="rounded-pill border bg-card px-1.5 py-0.5 text-sm font-medium text-muted-foreground">
          {REQUEST_CATEGORY_LABELS[row.category as RequestCategory] ?? "Other"}
        </span>
      </div>
      <p className="order-3 min-w-0 basis-full text-sm break-words xl:order-none xl:basis-auto">{row.description}</p>
      <div className="order-2 xl:order-none">
        <span className={cn("rounded-pill px-1.5 py-0.5 text-sm font-medium", row.source === "portal" ? "bg-status-blue text-status-blue-fg" : "bg-status-grey text-status-grey-fg")}>
          {REQUEST_SOURCE_LABELS[row.source as keyof typeof REQUEST_SOURCE_LABELS] ?? row.source}
        </span>
      </div>
      <div className="order-4 min-w-0 flex-1 basis-40 xl:order-none xl:basis-auto">
        {canManage ? (
          <OptionSelect
            value={assignee}
            alignItemWithTrigger={false}
            options={[{ value: NONE, label: "Unassigned" }, ...people.filter((p) => p.active || p.id === row.assigned_to).map((p) => ({ value: p.id, label: p.name }))]}
            onChange={(v) => {
              const prev = assignee;
              setAssignee(v);
              start(async () => {
                const res = await assignRequest(row.id, v === NONE ? null : v);
                if (!res.ok) {
                  toast.error(res.error);
                  setAssignee(prev);
                  return;
                }
                router.refresh();
              });
            }}
            disabled={pending}
          />
        ) : (
          <span className="text-sm text-muted-foreground">{personName ?? "You"}</span>
        )}
      </div>
      <span className="order-4 text-sm text-muted-foreground tabular-nums xl:order-none">{formatDate(done ? row.completed_at ?? row.created_at : row.created_at)}</span>
      <div className="order-4 ml-auto xl:order-none xl:ml-0 xl:flex xl:justify-end">
        {done ? (
          canManage && (
            <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => resolve(false)}>
              <RotateCcw /> Reopen
            </Button>
          )
        ) : (
          <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => resolve(true)}>
            <Check /> Mark done
          </Button>
        )}
      </div>
    </li>
  );
}
