"use server";

import { z } from "zod";
import { todayIST } from "@/lib/dates";
import { getActionContext } from "@/features/studio/auth";
import { askModel } from "./extract";
import { PASTE_MAX } from "./limits";
import { interpretModelReply, type Interpreted } from "./output";
import { providerMode } from "./provider";
import { cleanPaste } from "./sanitize";

/**
 * "Paste a chat": reads a pasted conversation and returns values to PRE-FILL the enquiry form. It saves
 * nothing and sends nothing; a person reviews the form and presses Save (createLead). Owner/manager only.
 * Order: validate -> auth -> flag/config -> allowance (RPC, before the model) -> model -> validate output.
 * Every failure is the same safe result. Only the text's length and the outcome are logged, never the text.
 */
export type ReadChatResult =
  | { ok: true; data: Interpreted }
  | { ok: false; reason: "invalid" | "off" | "limit" | "failed"; error: string };

const input = z.object({ text: z.string().trim().min(1, "Paste a chat first").max(PASTE_MAX, `Keep it under ${PASTE_MAX.toLocaleString("en-IN")} characters`) });

function log(outcome: string, chars: number) {
  console.info(`[ai-intake] outcome=${outcome} chars=${chars}`);
}

export async function readChat(raw: { text: string }): Promise<ReadChatResult> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid", error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const chat = cleanPaste(parsed.data.text);
  if (chat.length === 0) return { ok: false, reason: "invalid", error: "Paste a chat first" };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return { ok: false, reason: "invalid", error: auth.error };

  if (providerMode(process.env) === "off") {
    log("off", chat.length);
    return { ok: false, reason: "off", error: "off" };
  }

  const { supabase, studioId } = auth.ctx;
  const { data: gate, error: gateErr } = await supabase.rpc("ai_intake_allow", { p_studio_id: studioId, p_chars: chat.length });
  const g = gate as { allowed?: boolean; usage_id?: string | null } | null;
  if (gateErr || !g) {
    log("allowance-error", chat.length);
    return { ok: false, reason: "failed", error: "allowance" };
  }
  if (!g.allowed || !g.usage_id) {
    log("limit", chat.length);
    return { ok: false, reason: "limit", error: "limit" };
  }

  let result: Interpreted | null = null;
  try {
    result = interpretModelReply(await askModel(chat, todayIST()), todayIST());
  } catch (err) {
    log(`error:${(err as { name?: string }).name ?? "unknown"}`, chat.length);
  }
  await supabase.rpc("ai_intake_finish", { p_usage: g.usage_id, p_status: result ? "ok" : "failed" });
  if (!result) {
    log("unreadable", chat.length);
    return { ok: false, reason: "failed", error: "failed" };
  }
  log("ok", chat.length);
  return { ok: true, data: result };
}
