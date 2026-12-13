"use client";

import { Pencil, Power, PowerOff } from "lucide-react";
import { Avatar } from "@/components/app/Avatar";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type { RosterMember } from "../queries";
import { PhoneVisibilityButton } from "./PhoneVisibilityButton";

/** One roster row: a card on phones, a single line on desktop. */
export function MemberRow({
  member,
  roleName,
  onEdit,
  onDeactivate,
  onReactivate,
}: {
  member: RosterMember;
  roleName: string | null;
  onEdit: () => void;
  onDeactivate: () => void;
  onReactivate: () => void;
}) {
  return (
    <li
      className={cn(
        "table-card grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 p-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1.3fr)_7rem_auto]",
        !member.active && "opacity-60",
      )}
    >
      <div className="row-start-1 flex min-w-0 items-center gap-3 xl:row-start-auto">
        <Avatar name={member.name} />
        <div className="min-w-0">
          <p className="font-medium leading-tight">{member.name}</p>
          <p className="text-sm leading-tight text-muted-foreground">{member.role_title || "—"}</p>
        </div>
      </div>
      <div className="col-span-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm xl:contents">
      <div className="flex flex-wrap items-center gap-1.5 text-sm">
        <span
          className={cn(
            "rounded-pill px-1.5 py-0.5 text-sm font-medium",
            member.member_type === "in_house" ? "bg-status-green text-status-green-fg" : "bg-status-blue text-status-blue-fg",
          )}
        >
          {member.member_type === "in_house" ? "In-house" : "Freelancer"}
        </span>
        {!member.active && <span className="rounded-pill bg-status-grey px-1.5 py-0.5 text-sm font-medium text-status-grey-fg">Inactive</span>}
        {roleName && <span className="text-muted-foreground">{roleName}</span>}
      </div>
      <div className="flex min-w-0 items-center gap-1 text-sm">
        <span className="tabular-nums">{formatPhone(member.phone)}</span>
        <PhoneVisibilityButton id={member.id} visible={member.show_phone_to_client} hasPhone={member.phone !== null} />
      </div>
      <p className="text-sm tabular-nums xl:text-right">
        {member.day_rate === null ? <span className="text-muted-foreground">No rate</span> : <>{formatMoney(member.day_rate)}<span className="text-muted-foreground"> / day</span></>}
      </p>
      </div>
      <div className="col-start-2 row-start-1 flex justify-end gap-1 xl:col-start-auto xl:row-start-auto">
        <Button type="button" variant="outline" size="sm" onClick={onEdit}>
          <Pencil /> Edit
        </Button>
        {member.active ? (
          <Button type="button" variant="ghost" size="sm" onClick={onDeactivate} aria-label={`Deactivate ${member.name}`}>
            <PowerOff /> <span className="sr-only md:not-sr-only xl:sr-only">Deactivate</span>
          </Button>
        ) : (
          <Button type="button" variant="ghost" size="sm" onClick={onReactivate} aria-label={`Reactivate ${member.name}`}>
            <Power /> <span className="sr-only md:not-sr-only xl:sr-only">Reactivate</span>
          </Button>
        )}
      </div>
    </li>
  );
}
