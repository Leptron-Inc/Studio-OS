import { cn } from "@/lib/utils";

type Tone = "grey" | "amber" | "blue" | "green" | "red";

// new/not started = grey · in progress/pending = amber · review/sent = blue
// done/paid/accepted = green · overdue/lost = red
const TONES: Record<string, { tone: Tone; label?: string }> = {
  // leads
  new: { tone: "grey" },
  contacted: { tone: "amber" },
  quoted: { tone: "blue" },
  won: { tone: "green" },
  lost: { tone: "red" },
  // quotes
  draft: { tone: "grey" },
  sent: { tone: "blue" },
  viewed: { tone: "blue" },
  changes_requested: { tone: "amber", label: "Changes requested" },
  accepted: { tone: "green" },
  expired: { tone: "red" },
  // projects
  active: { tone: "amber" },
  completed: { tone: "green" },
  archived: { tone: "grey" },
  cancelled: { tone: "red" },
  // payments
  due: { tone: "amber" },
  partially_paid: { tone: "amber", label: "Partially paid" },
  paid: { tone: "green" },
  waived: { tone: "grey" },
  overdue: { tone: "red" },
  no_schedule: { tone: "grey", label: "No schedule" },
  // deliverables
  not_started: { tone: "grey", label: "Not started" },
  in_progress: { tone: "amber", label: "In progress" },
  review: { tone: "blue" },
  done: { tone: "green" },
  // client requests
  pending: { tone: "amber" },
};

const TONE_CLASS: Record<Tone, string> = {
  grey: "bg-status-grey text-status-grey-fg",
  amber: "bg-status-amber text-status-amber-fg",
  blue: "bg-status-blue text-status-blue-fg",
  green: "bg-status-green text-status-green-fg",
  red: "bg-status-red text-status-red-fg",
};

function humanize(s: string) {
  const t = s.replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function StatusBadge({ status, className, label }: { status: string; className?: string; label?: string }) {
  const def = TONES[status] ?? { tone: "grey" as Tone };
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-pill px-1.5 py-0.5 text-sm font-medium",
        TONE_CLASS[def.tone],
        className,
      )}
    >
      {label ?? def.label ?? humanize(status)}
    </span>
  );
}
