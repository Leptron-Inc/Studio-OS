"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { firstIssue, getActionContext, type ActionResult, type ActionResultWith } from "@/features/studio/auth";
import { parseCsv } from "./csv";
import { guessMapping, mappingProblem, type Mapping } from "./fields";
import { MAX_BYTES, MAX_COLUMNS, MAX_ROWS, PREVIEW_LIST_LIMIT } from "./limits";
import { planImport, type Existing, type Plan } from "./plan";
import { allRows } from "./rows";
import { analyzeSchema, confirmSchema, previewSchema, undoSchema } from "./schemas";

/**
 * CSV import of enquiries. Owner/manager only, every step. Nothing here writes until confirmImport, and that
 * re-reads and re-checks the whole file on the server: the browser never sends rows, only the file text and
 * the column choices. The database then checks every row again (import_leads) and writes all or nothing.
 */
const LIMITS = { maxRows: MAX_ROWS, maxColumns: MAX_COLUMNS };

export type Analysis = { headers: string[]; mapping: Mapping; rowCount: number; sample: string[][] };

export async function analyzeCsv(input: { csvText: string }): Promise<ActionResultWith<Analysis>> {
  const parsed = analyzeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const csv = parseCsv(parsed.data.csvText, LIMITS);
  if (!csv.ok) return { ok: false, error: csv.error };
  return { ok: true, data: { headers: csv.headers, mapping: guessMapping(csv.headers), rowCount: csv.rows.length, sample: csv.rows.slice(0, 3).map((r) => r.slice(0, csv.headers.length)) } };
}

/** Phones and emails of the studio's existing enquiries, for the duplicate check in the preview. */
async function loadExisting(supabase: SupabaseClient<Database>, studioId: string): Promise<Existing> {
  const phones = new Set<string>();
  const emails = new Set<string>();
  const names = new Map<string, string>();
  for (let page = 0; page < 60; page++) {
    const { data, error } = await supabase.from("leads").select("name, phone, email").eq("studio_id", studioId).order("created_at").range(page * 1000, page * 1000 + 999);
    if (error) throw new Error(error.message);
    for (const l of data ?? []) {
      if (l.phone) { phones.add(l.phone); if (!names.has(l.phone)) names.set(l.phone, l.name); }
      if (l.email) { const e = l.email.toLowerCase(); emails.add(e); if (!names.has(e)) names.set(e, l.name); }
    }
    if ((data ?? []).length < 1000) break;
  }
  return { phones, emails, names };
}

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

async function prepare(csvText: string, mapping: Mapping, auth: { supabase: SupabaseClient<Database>; studioId: string }) {
  if (Buffer.byteLength(csvText, "utf8") > MAX_BYTES) return { error: "That file is too big (2 MB is the limit)." } as const;
  const csv = parseCsv(csvText, LIMITS);
  if (!csv.ok) return { error: csv.error } as const;
  if (mapping && Object.values(mapping).some((i) => i !== null && i >= csv.headers.length)) return { error: "A chosen column is not in the file." } as const;
  const problem = mappingProblem(mapping);
  if (problem) return { error: problem } as const;
  const results = allRows(csv.rows, mapping, csv.headers.length);
  const plan = planImport(results, await loadExisting(auth.supabase, auth.studioId));
  return { plan } as const;
}

export async function previewImport(input: { csvText: string; mapping: Mapping }): Promise<ActionResultWith<Preview>> {
  const parsed = previewSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const r = await prepare(parsed.data.csvText, parsed.data.mapping, auth.ctx);
  if (r.error !== undefined) return { ok: false, error: r.error };
  const { plan } = r;
  return {
    ok: true,
    data: {
      total: plan.toImport.length + plan.duplicates.length + plan.errors.length + plan.blank,
      willImport: plan.toImport.length,
      duplicateCount: plan.duplicates.length,
      errorCount: plan.errors.length,
      blank: plan.blank,
      flaggedCount: plan.flagged.length,
      duplicates: plan.duplicates.slice(0, PREVIEW_LIST_LIMIT),
      errors: plan.errors.slice(0, PREVIEW_LIST_LIMIT),
      flagged: plan.flagged.slice(0, PREVIEW_LIST_LIMIT),
      sample: plan.toImport.slice(0, 5).map(({ row, value: v }) => ({ row, name: v.name, phone: v.phone, email: v.email, city: v.city, wedding_date: v.wedding_date })),
    },
  };
}

export async function confirmImport(input: { csvText: string; mapping: Mapping; filename: string }): Promise<ActionResultWith<{ imported: number; skipped: number; batchId: string | null }>> {
  const parsed = confirmSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const r = await prepare(parsed.data.csvText, parsed.data.mapping, auth.ctx);
  if (r.error !== undefined) return { ok: false, error: r.error };
  if (r.plan.toImport.length === 0) return { ok: false, error: "There are no new enquiries to import." };

  // Only rows that passed every check above are sent (bad rows are left out). Duplicates of existing
  // enquiries are already filtered; the database checks duplicates again itself and is the authority.
  const rows = r.plan.toImport.map((x) => x.value);
  const { data, error } = await auth.ctx.supabase.rpc("import_leads", { p_studio_id: auth.ctx.studioId, p_filename: parsed.data.filename, p_rows: rows });
  if (error) return { ok: false, error: error.code === "22023" ? `The import was refused, nothing was saved. ${error.message}` : "Couldn't import. Nothing was saved. Please try again." };
  const res = data as { batch_id: string | null; imported: number; skipped_duplicates: number };
  revalidatePath("/app/enquiries");
  revalidatePath("/app");
  return { ok: true, data: { imported: res.imported, skipped: res.skipped_duplicates + r.plan.duplicates.length, batchId: res.batch_id } };
}

export async function undoImport(input: { batchId: string }): Promise<ActionResultWith<{ deleted: number }>> {
  const parsed = undoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { data, error } = await auth.ctx.supabase.rpc("undo_import", { p_batch: parsed.data.batchId });
  if (error) return { ok: false, error: error.code === "22023" ? error.message : "Couldn't undo this import. Please try again." };
  revalidatePath("/app/enquiries");
  revalidatePath("/app/enquiries/import");
  revalidatePath("/app");
  return { ok: true, data: { deleted: (data as { deleted: number }).deleted } };
}

export type { ActionResult };
