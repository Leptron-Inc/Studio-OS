import type { Database } from "@/lib/database.types";

export type DeliverableStatus = Database["public"]["Enums"]["deliverable_status"];

/** Enum values stay as they are in the database; the labels follow the PRD wording. */
export const DELIVERABLE_STATUSES = ["not_started", "in_progress", "review", "done"] as const satisfies readonly DeliverableStatus[];

export const DELIVERABLE_STATUS_LABELS: Record<DeliverableStatus, string> = {
  not_started: "Not started",
  in_progress: "Editing",
  review: "Review",
  done: "Ready",
};

export const DELIVERABLE_PAGE_SIZE = 50;
export const UNASSIGNED = "none";
