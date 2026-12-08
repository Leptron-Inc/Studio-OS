import { format, parseISO } from "date-fns";

/** "18:00:00" -> "6 pm", "18:30" -> "6:30 pm". */
export function formatTime(t: string | null): string | null {
  if (!t) return null;
  const [h, m] = t.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  const suffix = h < 12 ? "am" : "pm";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${hour} ${suffix}` : `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function timeRange(start: string | null, end: string | null): string | null {
  const s = formatTime(start);
  const e = formatTime(end);
  if (s && e) return `${s} – ${e}`;
  return s ?? (e ? `until ${e}` : null);
}

/** Event dates have no time zone: "Sat, 10 Jan 2027". */
export function eventDate(d: string | null): string | null {
  return d ? format(parseISO(d), "EEE, d MMM yyyy") : null;
}

/** "2 Candid Photographers", "1 Drone Operator", "2 Candid Photographers (full day)". The plural goes on the name, before any "(full day)" suffix. */
export function crewLabel(role: string, qty: number): string {
  if (qty === 1) return `1 ${role}`;
  const m = /^(.*?)(\s*\([^)]*\))?$/.exec(role);
  const name = m?.[1] ?? role;
  const suffix = m?.[2] ?? "";
  return `${qty} ${/s$/i.test(name) ? name : `${name}s`}${suffix}`;
}

/** "Asha & Rohan", or "Asha". */
export function coupleName(client: { name: string | null; partner_name: string | null } | null): string | null {
  const a = client?.name?.trim();
  const b = client?.partner_name?.trim();
  if (a && b) return `${a} & ${b}`;
  return a || b || null;
}

export function firstName(client: { name: string | null } | null): string | null {
  return client?.name?.trim().split(/\s+/)[0] ?? null;
}
