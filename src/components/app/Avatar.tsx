import { cn } from "@/lib/utils";

const TONES = [
  "bg-status-blue text-status-blue-fg",
  "bg-status-green text-status-green-fg",
  "bg-status-amber text-status-amber-fg",
  "bg-status-purple text-status-purple-fg",
] as const;

/** Up to two initials from a name ("Asha Sample" -> "AS"). */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

/** Round initials avatar. The tint is picked from the name, so the same person always gets the same colour. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const tone = TONES[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length];
  return (
    <span aria-hidden className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-medium", tone, className)}>
      {initials(name) || "?"}
    </span>
  );
}
