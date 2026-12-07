import Link from "next/link";
import { formatDate } from "@/lib/dates";
import type { OpenFootage } from "../queries";
import { FootageSlotRow } from "./FootageSlotRow";

/** Crew view: their own slots that are not recorded yet, newest event last. */
export function MyFootage({ slots }: { slots: OpenFootage[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {slots.map((s) => (
        <li key={s.id} className="rounded-card bg-card p-4">
          <p className="mb-2 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{s.event_name}</span> · {formatDate(s.event_date)} ·{" "}
            <Link href={`/app/projects/${s.project_id}/footage`} className="hover:underline">
              {s.project_name}
            </Link>
          </p>
          <ul>
            <FootageSlotRow slot={s} showName={false} />
          </ul>
        </li>
      ))}
    </ul>
  );
}
