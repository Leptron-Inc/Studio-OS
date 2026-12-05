/** Pure helpers for the roster and the crew dropdown. No imports, so node --test can run them. */

export type Assignable = {
  id: string;
  name: string;
  member_type: "in_house" | "freelancer";
  priority: number;
  default_crew_role_id: string | null;
};

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "en", { sensitivity: "base" });

/**
 * Dropdown order for a crew slot: in-house first, then freelancers by priority.
 * Inside each group, people whose default crew role matches the slot come first.
 */
export function sortForAssignment<M extends Assignable>(members: M[], crewRoleId: string | null): M[] {
  const fits = (m: M) => (crewRoleId && m.default_crew_role_id === crewRoleId ? 0 : 1);
  return [...members].sort((a, b) => {
    if (a.member_type !== b.member_type) return a.member_type === "in_house" ? -1 : 1;
    if (fits(a) !== fits(b)) return fits(a) - fits(b);
    if (a.member_type === "freelancer" && a.priority !== b.priority) return a.priority - b.priority;
    return byName(a, b);
  });
}

/** Active freelancers per crew role, in call order (lowest priority number first). */
export function benchByRole<M extends Assignable & { active: boolean }>(members: M[], roles: { id: string; name: string }[]) {
  return roles
    .map((role) => ({
      role,
      members: members
        .filter((m) => m.active && m.member_type === "freelancer" && m.default_crew_role_id === role.id)
        .sort((a, b) => a.priority - b.priority || byName(a, b)),
    }))
    .filter((g) => g.members.length > 0);
}

/** Move one item (drag or arrow buttons). Out-of-range moves return the list unchanged. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item as T);
  return next;
}
