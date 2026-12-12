"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { undoImport } from "../actions";
import { RELOAD_MESSAGE } from "../client";
import type { ImportBatch } from "../queries";

export function RecentImports({ batches }: { batches: ImportBatch[] }) {
  const router = useRouter();
  const [target, setTarget] = useState<ImportBatch | null>(null);
  const [pending, start] = useTransition();

  if (batches.length === 0) return null;

  function undo() {
    if (!target) return;
    const id = target.id;
    start(async () => {
      // a page from before a deploy calls an action that no longer exists: the call throws, so say what to do
      const res = await undoImport({ batchId: id }).catch(() => ({ ok: false as const, error: RELOAD_MESSAGE }));
      if (res.ok) {
        toast.success(`Undone. ${res.data.deleted} enquiries removed.`);
        setTarget(null);
        router.refresh();
      } else {
        toast.error(res.error);
        setTarget(null);
      }
    });
  }

  return (
    <section aria-labelledby="recent-imports" className="flex flex-col gap-3">
      <h2 id="recent-imports" className="text-base font-medium">Recent imports</h2>
      <ul className="flex flex-col gap-2">
        {batches.map((b) => (
          <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-card p-3 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium">{b.filename || "Untitled file"}</p>
              <p className="text-muted-foreground">
                {formatDate(b.created_at)} · {b.imported} imported{b.skipped > 0 ? `, ${b.skipped} duplicates skipped` : ""}
                {b.undone_at ? " · undone" : ""}
              </p>
            </div>
            {b.canUndo && (
              <Button variant="outline" size="sm" onClick={() => setTarget(b)}>Undo import</Button>
            )}
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        An import can be undone for 7 days, as long as none of its enquiries has been edited, quoted or booked.
      </p>
      <AlertDialog open={target !== null} onOpenChange={(o) => !o && !pending && setTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Undo this import?</AlertDialogTitle>
            <AlertDialogDescription>
              This deletes the {target?.imported} enquiries imported from {target?.filename || "this file"}. If any of them has been changed
              since, nothing is deleted and you will be told why.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Keep them</AlertDialogCancel>
            <Button variant="destructive" onClick={undo} disabled={pending}>{pending ? "Undoing…" : "Undo import"}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
