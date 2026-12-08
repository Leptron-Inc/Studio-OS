"use client";

import { FlaskConical } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { removeDemoWedding } from "../actions";

/** Shown on the dashboard while a demo wedding exists. One click removes it (after a confirm). */
export function DemoBanner({ projectId, hidden }: { projectId: string; hidden: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-3 rounded-card bg-status-blue p-4 text-status-blue-fg sm:flex-row sm:items-center sm:justify-between" role="status">
      <div className="flex items-start gap-3">
        <FlaskConical className="mt-0.5 size-5 shrink-0" aria-hidden />
        <p className="text-sm">
          <span className="font-medium">You&apos;re looking at a demo wedding.</span>{" "}
          {hidden
            ? "It is left out of all your numbers now that you have real data. Remove it when you're done."
            : "Everything on this page that comes from it is sample data. Remove it when you're done."}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`/app/projects/${projectId}`} />}>Open demo</Button>
        <Button variant="destructive" size="sm" disabled={pending} onClick={() => setOpen(true)}>Remove demo</Button>
      </div>
      <ConfirmDialog
        open={open} onOpenChange={setOpen}
        title="Remove the demo wedding?"
        description="This deletes the sample enquiries, quote, project, events, crew, payments and requests. Your own data is not touched."
        confirmLabel="Remove demo"
        onConfirm={() =>
          start(async () => {
            const res = await removeDemoWedding();
            if (!res.ok) return void toast.error(res.error);
            toast.success("Demo wedding removed.");
            router.refresh();
          })
        }
      />
    </div>
  );
}
