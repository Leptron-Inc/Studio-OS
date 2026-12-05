"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/dates";
import { listUpcomingAssignments, setMemberActive, type UpcomingAssignment } from "../actions";

/** Deactivate confirm. Lists upcoming assignments first so nobody is left unstaffed by surprise. */
export function DeactivateDialog({ member, onClose }: { member: { id: string; name: string } | null; onClose: () => void }) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<{ id: string; rows: UpcomingAssignment[] | null } | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!member) return;
    let cancelled = false;
    void listUpcomingAssignments(member.id).then((res) => {
      if (!cancelled) setLoaded({ id: member.id, rows: res.ok ? res.data : null });
    });
    return () => {
      cancelled = true;
    };
  }, [member]);

  const rows = member && loaded?.id === member.id ? loaded.rows : undefined; // undefined = still loading
  const failed = member !== null && loaded?.id === member.id && loaded.rows === null;

  return (
    <AlertDialog open={member !== null} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Deactivate {member?.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            They won&apos;t show up in crew dropdowns. Slots they&apos;re already on stay assigned until you change them.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {member && rows === undefined && !failed && <Skeleton className="h-16 w-full" />}
        {failed && <p className="text-sm text-destructive">Couldn&apos;t check their upcoming assignments.</p>}
        {rows && rows.length > 0 && (
          <div className="rounded-lg bg-status-amber p-3 text-sm text-status-amber-fg">
            <p className="font-medium">
              {member?.name} has {rows.length} upcoming assignment{rows.length === 1 ? "" : "s"}:
            </p>
            <ul className="mt-1.5 flex max-h-40 flex-col gap-1 overflow-y-auto">
              {rows.map((r) => (
                <li key={r.slotId}>
                  <Link href={`/app/projects/${r.projectId}/crew`} className="underline underline-offset-2">
                    {formatDate(r.date)} · {r.eventName} · {r.projectName}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={pending || !member}
            onClick={() =>
              member &&
              start(async () => {
                const res = await setMemberActive(member.id, false);
                if (!res.ok) return void toast.error(res.error);
                toast.success(`${member.name} deactivated`);
                onClose();
                router.refresh();
              })
            }
          >
            {rows && rows.length > 0 ? "Deactivate anyway" : "Deactivate"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
