import { Clock, MapPin, UserRound, Users } from "lucide-react";
import type { Option } from "@/components/app/OptionSelect";
import { eventDate, timeRange } from "@/features/public-quote/format";
import { sortForAssignment } from "@/features/team/sort";
import { UNASSIGNED } from "../../crew/constants";
import type { CrewEvent, CrewMember, CrewRoleOption, CrewSlot } from "../../crew/queries";
import { CrewBadge } from "../ProjectBadges";
import { AddSlotButton } from "./AddSlotButton";
import { CrewSlotRow } from "./CrewSlotRow";

/** Dropdown options for one slot: in-house first, then freelancers by priority; busy people are flagged. */
function optionsFor(slot: CrewSlot, members: CrewMember[], conflicts: CrewEvent["conflicts"]): Option[] {
  const pool = members.filter((m) => m.active || m.id === slot.team_member_id);
  return [
    { value: UNASSIGNED, label: "Unassigned" },
    ...sortForAssignment(pool, slot.crew_role_id).map((m) => ({
      value: m.id,
      label: [m.name, m.member_type === "freelancer" && "freelancer", !m.active && "inactive", (conflicts[m.id]?.length ?? 0) > 0 && "booked that day"]
        .filter(Boolean)
        .join(" · "),
    })),
  ];
}

export function EventCrewCard({
  event,
  members,
  roles,
  manager,
}: {
  event: CrewEvent;
  members: CrewMember[];
  roles: CrewRoleOption[];
  manager: boolean;
}) {
  const assigned = event.slots.filter((s) => s.team_member_id).length;
  const when = timeRange(event.start_time, event.end_time);
  const where = [event.venue, event.city].filter(Boolean).join(", ");
  const names = Object.fromEntries(members.map((m) => [m.id, m.name]));

  return (
    <li className="rounded-card bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-primary uppercase">{eventDate(event.date) ?? "Date to be confirmed"}</p>
          <h3 className="mt-0.5 text-base font-medium break-words">{event.name}</h3>
        </div>
        <CrewBadge assigned={assigned} total={event.slots.length} />
      </div>
      {(when || where) && (
        <div className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:gap-4">
          {when && (
            <span className="flex items-center gap-1.5">
              <Clock className="size-4" /> {when}
            </span>
          )}
          {where && (
            <span className="flex min-w-0 items-center gap-1.5">
              <MapPin className="size-4 shrink-0" /> <span className="break-words">{where}</span>
            </span>
          )}
        </div>
      )}

      <div className="mt-3 border-t pt-3">
        {event.slots.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {manager ? "No crew slots yet. Add the roles you need for this event." : "No crew slots for this event."}
          </p>
        ) : manager ? (
          <ul className="flex flex-col divide-y">
            {event.slots.map((s) => (
              <CrewSlotRow key={s.id} slot={s} options={optionsFor(s, members, event.conflicts)} names={names} conflicts={event.conflicts} />
            ))}
          </ul>
        ) : (
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {event.slots.map((s) => (
              <li key={s.id} className="flex min-w-0 items-center gap-2 text-sm">
                <UserRound className="size-4 shrink-0 text-muted-foreground" />
                <span className="break-words">{s.slot_label}</span>
                <span className="ml-auto text-right break-words text-muted-foreground">{s.team_member_id ? (names[s.team_member_id] ?? "Assigned") : "Unassigned"}</span>
              </li>
            ))}
          </ul>
        )}
        {manager && (
          <div className="mt-3 flex items-center justify-between gap-2">
            {event.date === null && event.slots.length > 0 ? (
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Users className="size-3.5" /> Set a date to get clash warnings.
              </span>
            ) : (
              <span />
            )}
            <AddSlotButton eventId={event.id} roles={roles} />
          </div>
        )}
      </div>
    </li>
  );
}
