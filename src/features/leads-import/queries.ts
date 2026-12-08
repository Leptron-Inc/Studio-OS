import "server-only";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/features/studio/queries";
import { UNDO_DAYS } from "./limits";

export type ImportBatch = { id: string; filename: string | null; imported: number; skipped: number; created_at: string; undone_at: string | null; canUndo: boolean };

/** The studio's recent imports (owner/manager only: RLS hides the table from crew). */
export async function listImportBatches(): Promise<ImportBatch[]> {
  const { studio } = await requireRole(["owner", "manager"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("import_batches")
    .select("id, filename, row_count, skipped_duplicates, created_at, undone_at")
    .eq("studio_id", studio.id)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw new Error(error.message);
  const cutoff = Date.now() - UNDO_DAYS * 86_400_000;
  return (data ?? []).map((b) => ({
    id: b.id, filename: b.filename, imported: b.row_count, skipped: b.skipped_duplicates, created_at: b.created_at, undone_at: b.undone_at,
    canUndo: b.undone_at === null && new Date(b.created_at).getTime() >= cutoff,
  }));
}
