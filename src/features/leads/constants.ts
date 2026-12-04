import type { Database } from "@/lib/database.types";

export type LeadStatus = Database["public"]["Enums"]["lead_status"];

/** PRD flow: new → contacted → quoted → won / lost */
export const LEAD_STATUSES = ["new", "contacted", "quoted", "won", "lost"] as const satisfies readonly LeadStatus[];
export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  quoted: "Quoted",
  won: "Won",
  lost: "Lost",
};

/** All sources stored in leads.source. */
export const LEAD_SOURCES = ["manual", "enquiry_form", "instagram", "referral", "ai_paste", "csv", "other"] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];
export const LEAD_SOURCE_LABELS: Record<LeadSource, string> = {
  manual: "Call / walk-in",
  enquiry_form: "Enquiry form",
  instagram: "Instagram",
  referral: "Referral",
  ai_paste: "Pasted chat",
  csv: "CSV import",
  other: "Other",
};
/** Sources a person can pick; the rest are set by the system. */
export const PICKABLE_SOURCES: LeadSource[] = ["manual", "instagram", "referral", "other"];

export function sourceLabel(source: string): string {
  return (LEAD_SOURCE_LABELS as Record<string, string>)[source] ?? source;
}

export const LOST_REASON_CHIPS = [
  "Budget",
  "Date not available",
  "Went with another studio",
  "No response",
  "Wedding cancelled",
];

export const LEADS_PAGE_SIZE = 50;
