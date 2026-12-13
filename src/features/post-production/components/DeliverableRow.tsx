"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { DeliverableRow as Row } from "../queries";
import { AssigneeSelect, type Member } from "./AssigneeSelect";
import { DeliverableStatusSelect } from "./DeliverableStatusSelect";
import { DueDateCell } from "./DueDateCell";
import { GalleryLinkButton } from "./GalleryLinkButton";
import { VisibleSwitch } from "./VisibleSwitch";

export const ROW_GRID =
  "xl:grid xl:grid-cols-[1.75rem_minmax(0,1.2fr)_minmax(0,1.3fr)_10rem_9rem_12rem_8rem_3.5rem] xl:items-center xl:gap-3";
export const ROW_GRID_NO_PROJECT =
  "xl:grid xl:grid-cols-[1.75rem_minmax(0,2fr)_10rem_9rem_12rem_8rem_3.5rem_2rem] xl:items-center xl:gap-3";

const L = "text-xs font-medium text-muted-foreground xl:hidden";

/** One deliverable: a stacked card on phones and tablets, a table row from 1280px. */
export function DeliverableRow({
  row, members, today, selected, onSelect, showProject, onDelete,
}: {
  row: Row;
  members: Member[];
  today: string;
  selected: boolean;
  onSelect: (checked: boolean) => void;
  showProject: boolean;
  onDelete?: () => void;
}) {
  return (
    <li className={cn("flex flex-col gap-3 p-3 xl:py-2.5", showProject ? ROW_GRID : ROW_GRID_NO_PROJECT, selected && "bg-primary/5")}>
      <div className="flex items-start gap-3 xl:contents">
        <input
          type="checkbox"
          checked={selected}
          onChange={(e) => onSelect(e.target.checked)}
          aria-label={`Select ${row.name}`}
          className="mt-1 size-4 shrink-0 rounded accent-primary xl:mt-0"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-3 xl:contents">
          {showProject && (
            <div className="min-w-0 xl:order-none">
              <Link href={`/app/projects/${row.project_id}/deliverables`} className="block text-sm leading-tight font-medium hover:underline xl:truncate">
                {row.project_name}
              </Link>
              <span className="block text-xs text-muted-foreground">{row.first_event ? `First event ${formatDate(row.first_event)}` : "No event dates"}</span>
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm leading-tight font-medium">{row.name}</p>
            {row.spec && <p className="text-xs leading-tight text-muted-foreground">{row.spec}</p>}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-3 pl-7 sm:grid-cols-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.1fr)_auto_auto_auto] xl:contents xl:pl-0">
        <div className="flex min-w-0 flex-col gap-1 sm:col-span-2 md:col-span-1">
          <span className={L}>Assigned to</span>
          <AssigneeSelect id={row.id} assignedTo={row.assigned_to} members={members} />
        </div>
        <div className="flex min-w-0 flex-col gap-1 sm:col-span-2 md:col-span-1">
          <span className={L}>Status</span>
          <DeliverableStatusSelect id={row.id} status={row.status} />
        </div>
        <div className="flex min-w-0 flex-col gap-1 sm:col-span-2 md:col-span-1">
          <span className={L}>Due</span>
          <DueDateCell id={row.id} status={row.status} dueDate={row.due_date} today={today} editable />
        </div>
        <div className="flex min-w-0 flex-col gap-1 sm:col-span-3 md:col-span-1">
          <span className={L}>Gallery</span>
          <GalleryLinkButton id={row.id} name={row.name} url={row.gallery_url} editable />
        </div>
        <div className="flex min-w-0 col-span-2 flex-row items-center justify-between gap-1 sm:col-span-3 md:col-span-1 md:flex-col md:items-start md:justify-start">
          <span className={L}>Visible to client</span>
          <VisibleSwitch id={row.id} visible={row.visible_to_client} name={row.name} />
        </div>
        {!showProject && onDelete && (
          <div className="flex items-end justify-end sm:col-span-6 md:col-span-1 xl:items-center">
            <Button type="button" variant="ghost" size="icon-sm" aria-label={`Delete ${row.name}`} onClick={onDelete}>
              <Trash2 />
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}
