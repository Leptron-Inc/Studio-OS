"use client";

import { Plus, Search, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/app/EmptyState";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatPhoneForInput } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { setMemberActive } from "../actions";
import type { CrewRoleLite, RosterMember } from "../queries";
import type { MemberInput } from "../schemas";
import { benchByRole } from "../sort";
import { DeactivateDialog } from "./DeactivateDialog";
import { FreelancerPriorityList } from "./FreelancerPriorityList";
import { MemberRow } from "./MemberRow";
import { MemberSheet } from "./MemberSheet";

const TYPE_FILTERS = [
  { value: "all", label: "Everyone" },
  { value: "in_house", label: "In-house" },
  { value: "freelancer", label: "Freelancers" },
];

function toInput(m: RosterMember): MemberInput {
  return {
    name: m.name,
    role_title: m.role_title ?? "",
    phone: formatPhoneForInput(m.phone),
    show_phone_to_client: m.show_phone_to_client,
    member_type: m.member_type,
    default_crew_role_id: m.default_crew_role_id ?? "",
    day_rate: m.day_rate,
  };
}

/** Roster list with search, type filter, inactive toggle, add/edit sheet and the freelancer benches. */
export function TeamView({ members, roles }: { members: RosterMember[]; roles: CrewRoleLite[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [showInactive, setShowInactive] = useState(false);
  const [sheet, setSheet] = useState<{ open: boolean; member: RosterMember | null }>({ open: false, member: null });
  const [deactivating, setDeactivating] = useState<{ id: string; name: string } | null>(null);

  const roleName = useMemo(() => new Map(roles.map((r) => [r.id, r.name])), [roles]);
  const inactiveCount = members.filter((m) => !m.active).length;
  const shown = members.filter((m) => {
    if (!showInactive && !m.active) return false;
    if (type !== "all" && m.member_type !== type) return false;
    const needle = q.trim().toLowerCase();
    return !needle || `${m.name} ${m.role_title ?? ""}`.toLowerCase().includes(needle);
  });
  const benches = benchByRole(
    members.map((m) => ({ ...m, priority: m.priority })),
    roles,
  );

  const add = () => setSheet({ open: true, member: null });

  async function reactivate(m: RosterMember) {
    const res = await setMemberActive(m.id, true);
    if (!res.ok) return void toast.error(res.error);
    toast.success(`${m.name} is active again`);
    router.refresh();
  }

  if (members.length === 0) {
    return (
      <>
        <EmptyState icon={Users} title="No team members yet" description="Add your photographers, videographers and assistants. You'll assign them to events from each project's Crew tab.">
          <Button onClick={add}>
            <Plus /> Add your first team member
          </Button>
        </EmptyState>
        <MemberSheet open={sheet.open} onOpenChange={(o) => setSheet((s) => ({ ...s, open: o }))} memberId={null} roles={roles} />
      </>
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or title" aria-label="Search team" className="pl-8" />
        </div>
        <OptionSelect value={type} onChange={setType} options={TYPE_FILTERS} className="sm:w-40" />
        {inactiveCount > 0 && (
          <button
            type="button"
            aria-pressed={showInactive}
            onClick={() => setShowInactive((v) => !v)}
            className={cn(
              "min-h-9 rounded-full border px-3 text-sm pointer-coarse:min-h-11",
              showInactive ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted",
            )}
          >
            Show inactive ({inactiveCount})
          </button>
        )}
        <Button onClick={add} className="sm:ml-auto">
          <Plus /> Add member
        </Button>
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={Users} title="No one matches" description="Try a different search or filter.">
          <Button variant="outline" onClick={() => { setQ(""); setType("all"); }}>
            Clear filters
          </Button>
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((m) => (
            <MemberRow
              key={m.id}
              member={m}
              roleName={m.default_crew_role_id ? (roleName.get(m.default_crew_role_id) ?? null) : null}
              onEdit={() => setSheet({ open: true, member: m })}
              onDeactivate={() => setDeactivating({ id: m.id, name: m.name })}
              onReactivate={() => void reactivate(m)}
            />
          ))}
        </ul>
      )}

      <FreelancerPriorityList benches={benches.map((b) => ({ role: b.role, members: b.members.map((m) => ({ id: m.id, name: m.name, role_title: m.role_title })) }))} />

      <MemberSheet
        open={sheet.open}
        onOpenChange={(o) => setSheet((s) => ({ ...s, open: o }))}
        memberId={sheet.member?.id ?? null}
        defaults={sheet.member ? toInput(sheet.member) : undefined}
        roles={roles}
      />
      <DeactivateDialog member={deactivating} onClose={() => setDeactivating(null)} />
    </>
  );
}
