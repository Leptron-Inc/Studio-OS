import "server-only";
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { MODEL_TIMEOUT_MS } from "./limits";

/**
 * The only place that talks to Amazon Bedrock. Server-only. Credentials, region and model ID come from env
 * and are never logged or returned. The model gets a fixed system prompt and one user message, and NO tools.
 * Each attempt is cut off after 15 seconds; one retry, and only if the first attempt failed with a 5xx.
 */
type Config = { accessKeyId: string; secretAccessKey: string; region: string; modelId: string };

function config(): Config | null {
  const e = process.env;
  const c = {
    accessKeyId: (e.AI_INTAKE_AWS_ACCESS_KEY_ID ?? "").trim(),
    secretAccessKey: (e.AI_INTAKE_AWS_SECRET_ACCESS_KEY ?? "").trim(),
    region: (e.AI_INTAKE_AWS_REGION ?? "").trim(),
    modelId: (e.AI_INTAKE_MODEL_ID ?? "").trim(),
  };
  return c.accessKeyId && c.secretAccessKey && c.region && c.modelId ? c : null;
}

function httpStatus(err: unknown): number | null {
  const s = (err as { $metadata?: { httpStatusCode?: number } } | null)?.$metadata?.httpStatusCode;
  return typeof s === "number" ? s : null;
}

async function attempt(client: BedrockRuntimeClient, modelId: string, system: string, user: string): Promise<string> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), MODEL_TIMEOUT_MS);
  try {
    const out = await client.send(
      new ConverseCommand({
        modelId,
        system: [{ text: system }],
        messages: [{ role: "user", content: [{ text: user }] }],
        inferenceConfig: { maxTokens: 700, temperature: 0 },
      }),
      { abortSignal: abort.signal },
    );
    const text = out.output?.message?.content?.map((b) => ("text" in b && typeof b.text === "string" ? b.text : "")).join("") ?? "";
    return text;
  } finally {
    clearTimeout(timer);
  }
}

/** Returns the model's text reply, or throws (the caller turns any throw into the safe fallback). */
export async function askBedrock(system: string, user: string): Promise<string> {
  const c = config();
  if (!c) throw new Error("not configured");
  const client = new BedrockRuntimeClient({
    region: c.region,
    credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey },
    maxAttempts: 1, // our own single retry below, only for 5xx
  });
  try {
    return await attempt(client, c.modelId, system, user);
  } catch (err) {
    const status = httpStatus(err);
    if (status !== null && status >= 500) return await attempt(client, c.modelId, system, user);
    throw err;
  }
}
