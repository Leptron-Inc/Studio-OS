import Link from "next/link";
import { Avatar } from "@/components/app/Avatar";
import { StatusBadge } from "@/components/app/StatusBadge";
import { formatDate } from "@/lib/dates";
import { projectTypeLabel } from "../constants";
import type { ProjectListRow } from "../queries";
import { CrewBadge, PaymentBadge } from "./ProjectBadges";

const couple = (c: ProjectListRow["client"]) => (c ? [c.name, c.partner_name].filter(Boolean).join(" & ") : null);

/** Cards on phones, a table from md up. Client and payment columns only for owner/manager. */
export function ProjectsTable({ rows, money }: { rows: ProjectListRow[]; money: boolean }) {
  return (
    <>
      <ul className="flex flex-col gap-2 md:hidden">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/app/projects/${r.id}`} className="flex flex-col gap-2 rounded-card border bg-card p-4 shadow-card active:bg-subcard">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium break-words">{r.name}</p>
                  <p className="text-xs text-muted-foreground break-words">
                    {[projectTypeLabel(r.type), money ? couple(r.client) : null].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="mr-auto text-muted-foreground">{r.first_event ? formatDate(r.first_event) : "No dates yet"}</span>
                {money && <PaymentBadge state={r.payment} />}
                <CrewBadge {...r.crew} />
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <div className="table-card hidden overflow-x-auto md:block">
        <div className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="border-b text-left text-sm text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">Project</th>
              {money && <th className="hidden px-4 py-2.5 font-medium xl:table-cell">Client</th>}
              <th className="px-4 py-2.5 font-medium">First event</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              {money && <th className="px-4 py-2.5 font-medium">Payment</th>}
              <th className="px-4 py-2.5 font-medium">Crew</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.id} className="relative hover:bg-subcard">
                <td className="max-w-64 px-4 py-3">
                  {/* the link's ::after covers the row, so the whole row is clickable */}
                  <Link href={`/app/projects/${r.id}`} className="block font-medium break-words after:absolute after:inset-0 hover:underline">
                    {r.name}
                  </Link>
                  <span className="text-xs text-muted-foreground">{projectTypeLabel(r.type)}</span>
                </td>
                {money && (
                  <td className="hidden max-w-64 px-4 py-3 xl:table-cell">
                    {r.client ? (
                      <span className="flex items-center gap-2.5">
                        <Avatar name={r.client.name} className="size-7" />
                        <span className="break-words">{couple(r.client)}</span>
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                )}
                <td className="px-4 py-3 whitespace-nowrap">{r.first_event ? formatDate(r.first_event) : <span className="text-muted-foreground">No dates</span>}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={r.status} />
                </td>
                {money && (
                  <td className="px-4 py-3">
                    <PaymentBadge state={r.payment} />
                  </td>
                )}
                <td className="px-4 py-3">
                  <CrewBadge {...r.crew} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>
    </>
  );
}
