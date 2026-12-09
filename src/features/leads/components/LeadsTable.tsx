"use client";

import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Avatar } from "@/components/app/Avatar";
import { StatusBadge } from "@/components/app/StatusBadge";
import { formatDate } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { waLink } from "@/lib/whatsapp";
import { sourceLabel } from "../constants";
import type { LeadRow } from "../queries";
import { FollowUpText } from "./FollowUpText";

/** Desktop: table. Phones: cards. Clicking a row opens the detail drawer (?lead=id). */
export function LeadsTable({ rows }: { rows: LeadRow[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function hrefFor(id: string) {
    const next = new URLSearchParams(params.toString());
    next.set("lead", id);
    return `${pathname}?${next.toString()}`;
  }
  const open = (id: string) => router.push(hrefFor(id), { scroll: false });
  const closed = (s: string) => s === "won" || s === "lost";

  const chat = (phone: string | null) => {
    const href = waLink(phone);
    return href ? (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        aria-label={`WhatsApp ${formatPhone(phone)}`}
        className="inline-flex size-7 items-center justify-center rounded-md text-primary pointer-coarse:size-11 hover:bg-primary/10"
      >
        <MessageCircle className="size-4" />
      </a>
    ) : null;
  };

  return (
    <>
      {/* Phones */}
      <ul className="flex flex-col gap-2 md:hidden">
        {rows.map((r) => (
          <li key={r.id}>
            <div
              role="link"
              tabIndex={0}
              onClick={() => open(r.id)}
              onKeyDown={(e) => e.key === "Enter" && open(r.id)}
              className="flex flex-col gap-2 rounded-card bg-card p-4 active:bg-muted"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {r.name}
                    {r.partner_name && <span className="font-normal text-muted-foreground"> &amp; {r.partner_name}</span>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(r.created_at)} · {sourceLabel(r.source)}
                  </p>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate text-muted-foreground">
                  {[r.wedding_date && `Wedding ${formatDate(r.wedding_date)}`, r.city].filter(Boolean).join(" · ") || "No date yet"}
                </span>
                {chat(r.phone)}
              </div>
              {r.follow_up_on && (
                <p className="text-xs text-muted-foreground">
                  Follow up: <FollowUpText date={r.follow_up_on} closed={closed(r.status)} />
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>

      {/* Desktop */}
      <div className="relative hidden max-w-full overflow-x-auto rounded-card bg-card p-1 md:block">
        <div className="subcard w-max min-w-full">
        <table className="w-full text-sm">
          <thead className="border-b text-left text-sm text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">Received</th>
              <th className="px-4 py-2.5 font-medium">Name</th>
              <th className="px-4 py-2.5 font-medium">Phone</th>
              <th className="px-4 py-2.5 font-medium">Wedding</th>
              <th className="px-4 py-2.5 font-medium">City</th>
              <th className="hidden px-4 py-2.5 font-medium xl:table-cell">Source</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium">Follow-up</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.id} onClick={() => open(r.id)} className="cursor-pointer hover:bg-card">
                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{formatDate(r.created_at)}</td>
                <td className="max-w-64 px-4 py-3">
                  <span className="flex items-center gap-2.5">
                    <Avatar name={r.name} className="size-7" />
                    <Link
                      href={hrefFor(r.id)}
                      scroll={false}
                      onClick={(e) => e.stopPropagation()}
                      className="block min-w-0 truncate font-medium hover:underline"
                    >
                      {r.name}
                      {r.partner_name && <span className="font-normal text-muted-foreground"> &amp; {r.partner_name}</span>}
                    </Link>
                  </span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    {formatPhone(r.phone)}
                    {chat(r.phone)}
                  </span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">{formatDate(r.wedding_date)}</td>
                <td className="max-w-32 truncate px-4 py-3">{r.city ?? "—"}</td>
                <td className="hidden px-4 py-3 whitespace-nowrap text-muted-foreground xl:table-cell">{sourceLabel(r.source)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={r.status} />
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <FollowUpText date={r.follow_up_on} closed={closed(r.status)} />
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
