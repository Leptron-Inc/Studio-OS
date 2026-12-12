import type { ActionResultWith } from "@/features/studio/auth";

/** Shown when the server did not answer as the wizard expects: a page from before a deploy, a dropped connection, a signed-out tab. */
export const RELOAD_MESSAGE = "Reload the page and try again.";

/**
 * One call to the CSV upload route (POST /app/enquiries/import/upload). The file is sent as is (multipart), never as text inside
 * JSON. Every answer the route means to give is { ok, data | error }, also for 413 (too big); anything else (not JSON, 404/405 after
 * a deploy changed the route, a network error) becomes the reload message.
 */
export async function postImportStep<T>(step: "analyze" | "preview" | "confirm", file: File, mapping?: unknown): Promise<ActionResultWith<T>> {
  const form = new FormData();
  form.set("step", step);
  form.set("file", file, file.name);
  if (mapping !== undefined) form.set("mapping", JSON.stringify(mapping));
  try {
    const res = await fetch("/app/enquiries/import/upload", { method: "POST", body: form, credentials: "same-origin" });
    const body: unknown = await res.json().catch(() => null);
    if (body && typeof body === "object" && "ok" in body && typeof (body as { ok: unknown }).ok === "boolean") return body as ActionResultWith<T>;
  } catch {
    /* falls through to the reload message */
  }
  return { ok: false, error: RELOAD_MESSAGE };
}
