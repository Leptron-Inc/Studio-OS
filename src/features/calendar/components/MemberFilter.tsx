"use client";

import { useRouter } from "next/navigation";
import { OptionSelect } from "@/components/app/OptionSelect";
import type { CalendarMember } from "../queries";
import { calendarHref, type CalendarParams } from "../schemas";

const EVERYONE = "__all";

/** "Show Arjun's schedule": only events where this person holds a slot. */
export function MemberFilter({ members, params, today }: { members: CalendarMember[]; params: CalendarParams; today: string }) {
  const router = useRouter();
  const options = [{ value: EVERYONE, label: "Everyone" }, ...members.filter((m) => m.active || m.id === params.member).map((m) => ({ value: m.id, label: m.name }))];
  return (
    <div className="min-w-44 flex-1 sm:max-w-60 sm:flex-none">
      <OptionSelect
        value={params.member ?? EVERYONE}
        onChange={(v) => router.push(calendarHref({ ...params, member: v === EVERYONE ? undefined : v }, today))}
        options={options}
        placeholder="Everyone"
      />
    </div>
  );
}
