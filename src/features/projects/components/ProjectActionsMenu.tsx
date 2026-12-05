"use client";

import { Archive, CheckCheck, MoreHorizontal, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { deleteProject, setProjectStatus } from "../actions";
import type { ProjectStatus } from "../constants";
import type { EditProjectInput } from "../schemas";
import { DeleteProjectDialog } from "./DeleteProjectDialog";
import { EditProjectDialog } from "./EditProjectDialog";

const STATUS_TOAST = { active: "Project reopened", completed: "Marked completed", archived: "Project archived" } as const;

/** Owner/manager: edit, complete/reopen, archive/unarchive, delete. */
export function ProjectActionsMenu({
  projectId,
  name,
  status,
  fromQuote,
  moneyReceived,
  edit,
}: {
  projectId: string;
  name: string;
  status: ProjectStatus;
  fromQuote: boolean;
  moneyReceived: boolean;
  edit: EditProjectInput;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState<"archive" | "delete" | null>(null);
  const [pending, startTransition] = useTransition();

  const changeStatus = (next: "active" | "completed" | "archived") =>
    startTransition(async () => {
      const res = await setProjectStatus(projectId, next);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(STATUS_TOAST[next]);
      router.refresh();
    });

  async function archiveFromDialog() {
    setBusy("archive");
    const res = await setProjectStatus(projectId, "archived");
    setBusy(null);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setDeleteOpen(false);
    toast.success(STATUS_TOAST.archived);
    router.refresh();
  }

  async function remove() {
    setBusy("delete");
    const res = await deleteProject(projectId, name);
    setBusy(null);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setDeleteOpen(false);
    toast.success(fromQuote ? "Project deleted. The quote is back in draft." : "Project deleted");
    router.replace("/app/projects");
  }

  const archived = status === "archived" || status === "cancelled";
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button type="button" variant="outline" size="icon" aria-label="Project actions" disabled={pending} />}>
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onClick={() => setEditOpen(true)}>
            <Pencil /> Edit details
          </DropdownMenuItem>
          {status === "active" && (
            <DropdownMenuItem onClick={() => changeStatus("completed")}>
              <CheckCheck /> Mark completed
            </DropdownMenuItem>
          )}
          {status === "completed" && (
            <DropdownMenuItem onClick={() => changeStatus("active")}>
              <RotateCcw /> Reopen
            </DropdownMenuItem>
          )}
          {archived ? (
            <DropdownMenuItem onClick={() => changeStatus("active")}>
              <RotateCcw /> Unarchive
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={() => changeStatus("archived")}>
              <Archive /> Archive
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 /> Delete…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <EditProjectDialog open={editOpen} onOpenChange={setEditOpen} projectId={projectId} defaults={edit} />
      <DeleteProjectDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        name={name}
        fromQuote={fromQuote}
        moneyReceived={moneyReceived}
        busy={busy}
        onArchive={() => void archiveFromDialog()}
        onDelete={() => void remove()}
      />
    </>
  );
}
