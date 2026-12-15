"use client";

import { UserMinus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { removeMember, updateMemberRole } from "../actions/team";
import type { TeamAccessMember } from "../queries";

const ROLE_OPTIONS = [
  { value: "owner", label: "Owner" },
  { value: "manager", label: "Manager" },
  { value: "crew", label: "Crew" },
];
const ROLE_LABEL: Record<TeamAccessMember["role"], string> = { owner: "Owner", manager: "Manager", crew: "Crew" };
const isRole = (v: string): v is TeamAccessMember["role"] => v in ROLE_LABEL;

function initials(m: TeamAccessMember) {
  const src = m.name ?? m.email ?? "?";
  return src
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");
}

export function TeamAccessList({ members, canManage }: { members: TeamAccessMember[]; canManage: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [removing, setRemoving] = useState<TeamAccessMember | null>(null);

  function changeRole(m: TeamAccessMember, role: string) {
    if (!isRole(role) || role === m.role) return;
    startTransition(async () => {
      const res = await updateMemberRole({ memberId: m.id, role });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`${m.name ?? m.email ?? "Member"} is now ${ROLE_LABEL[role]}`);
      router.refresh();
    });
  }

  function remove(m: TeamAccessMember) {
    startTransition(async () => {
      const res = await removeMember({ memberId: m.id });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Access removed");
      router.refresh();
    });
  }

  return (
    <>
      <ul className="divide-y">
        {members.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
            <Avatar>
              {m.avatarUrl && <AvatarImage src={m.avatarUrl} alt="" />}
              <AvatarFallback>{initials(m)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium break-words">
                {m.name ?? m.email ?? "Unknown"}
                {m.isMe && <span className="font-normal text-muted-foreground"> (you)</span>}
              </p>
              {m.name && m.email && <p className="text-xs break-all text-muted-foreground">{m.email}</p>}
            </div>
            {canManage && !m.isMe ? (
              <div className="flex items-center gap-1">
                <OptionSelect
                  value={m.role}
                  onChange={(v) => changeRole(m, v)}
                  options={ROLE_OPTIONS}
                  className="w-32"
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${m.name ?? m.email ?? "member"}`}
                  disabled={pending}
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => setRemoving(m)}
                >
                  <UserMinus />
                </Button>
              </div>
            ) : (
              <Badge variant="secondary">{ROLE_LABEL[m.role]}</Badge>
            )}
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title={`Remove ${removing?.name ?? removing?.email ?? "this member"}?`}
        description="They will lose access to your studio straight away. Their name stays on past events."
        confirmLabel="Remove access"
        onConfirm={() => {
          if (removing) remove(removing);
        }}
      />
    </>
  );
}
