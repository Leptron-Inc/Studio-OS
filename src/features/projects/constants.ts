import type { Database } from "@/lib/database.types";

export type ProjectStatus = Database["public"]["Enums"]["project_status"];

/** List tabs. Cancelled projects sit with Archived (the UI doesn't offer "cancelled"). */
export const PROJECT_TABS = ["active", "completed", "archived"] as const;
export type ProjectTab = (typeof PROJECT_TABS)[number];
export const TAB_LABELS: Record<ProjectTab, string> = { active: "Active", completed: "Completed", archived: "Archived" };
export const TAB_STATUSES: Record<ProjectTab, ProjectStatus[]> = {
  active: ["active"],
  completed: ["completed"],
  archived: ["archived", "cancelled"],
};

export const PROJECT_SORTS = ["added", "first_event"] as const;
export type ProjectSort = (typeof PROJECT_SORTS)[number];
export const SORT_LABELS: Record<ProjectSort, string> = { added: "Date added", first_event: "First event date" };

export const PROJECT_TYPES = ["wedding", "engagement", "pre_wedding", "reception", "other"] as const;
export const PROJECT_TYPE_LABELS: Record<string, string> = {
  wedding: "Wedding",
  engagement: "Engagement",
  pre_wedding: "Pre-wedding",
  reception: "Reception",
  other: "Other",
};
export const projectTypeLabel = (t: string) => PROJECT_TYPE_LABELS[t] ?? t;

export const PROJECTS_PAGE_SIZE = 25;
/** Upper bound loaded per tab; search and sort run on these rows. */
export const PROJECTS_LOAD_LIMIT = 1000;
