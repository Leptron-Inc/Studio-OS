import "server-only";
import { askBedrock } from "./bedrock";
import { mockModelReply } from "./mock";
import { buildUserMessage, SYSTEM_PROMPT } from "./prompt";
import { providerMode } from "./provider";

/** One model call, for whichever backend is configured. Throws on any failure; never returns secrets. */
export async function askModel(chat: string, todayISO: string): Promise<string> {
  const mode = providerMode(process.env);
  if (mode === "mock") return mockModelReply(chat);
  if (mode === "bedrock") return askBedrock(SYSTEM_PROMPT, buildUserMessage(chat, todayISO, crypto.randomUUID().replace(/-/g, "")));
  throw new Error("off");
}
