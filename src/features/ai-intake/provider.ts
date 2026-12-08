/**
 * Which model backend to use, decided from env only (passed in, so it is testable). Fails safe: anything
 * missing or odd means "off". The mock is for local tests only: it needs AI_INTAKE_MOCK=1, a Supabase URL
 * on this machine, and a non-production build. A real deployment can never reach it. No imports.
 */
export type ProviderEnv = Record<string, string | undefined>;
export type Mode = "off" | "mock" | "bedrock";

export function isLocalUrl(url: string | undefined): boolean {
  try {
    const h = new URL(url ?? "").hostname;
    return h === "127.0.0.1" || h === "localhost";
  } catch {
    return false;
  }
}

export function providerMode(env: ProviderEnv): Mode {
  if (env.AI_INTAKE_ENABLED !== "1") return "off";
  if (env.AI_INTAKE_MOCK === "1") {
    return env.NODE_ENV !== "production" && isLocalUrl(env.NEXT_PUBLIC_SUPABASE_URL) ? "mock" : "off";
  }
  const need = ["AI_INTAKE_AWS_ACCESS_KEY_ID", "AI_INTAKE_AWS_SECRET_ACCESS_KEY", "AI_INTAKE_AWS_REGION", "AI_INTAKE_MODEL_ID"];
  return need.every((k) => (env[k] ?? "").trim() !== "") ? "bedrock" : "off";
}
