import type { Mapping } from "./fields";
import type { Plan } from "./plan";

export type Analysis = { headers: string[]; mapping: Mapping; rowCount: number; sample: string[][] };

export type Preview = {
  total: number;
  willImport: number;
  duplicateCount: number;
  errorCount: number;
  blank: number;
  flaggedCount: number;
  duplicates: Plan["duplicates"];
  errors: Plan["errors"];
  flagged: Plan["flagged"];
  sample: { row: number; name: string; phone: string | null; email: string | null; city: string | null; wedding_date: string | null }[];
};

export type ConfirmResult = { imported: number; skipped: number; batchId: string | null };
