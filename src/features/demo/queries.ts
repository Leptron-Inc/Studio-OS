import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { parseDemoState, type DemoState } from "./rule";

/** Owner/manager only (the RPC refuses anyone else, crew included). */
export async function getDemoState(supabase: SupabaseClient<Database>, studioId: string): Promise<DemoState> {
  const { data, error } = await supabase.rpc("demo_state", { p_studio_id: studioId });
  if (error) throw new Error(error.message);
  return parseDemoState(data);
}

/** The demo project's id, or null. Finances uses this to leave demo money out. Owner/manager only. */
export async function getDemoProjectId(supabase: SupabaseClient<Database>, studioId: string): Promise<string | null> {
  const { data, error } = await supabase.from("projects").select("id").eq("studio_id", studioId).eq("is_demo", true).limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.id ?? null;
}
