import { z } from "zod";
import { getActionContext } from "@/features/studio/auth";
import { analyzeCsvText, confirmImportText, previewImportText } from "@/features/leads-import/service";
import { MAX_BYTES, MAX_UPLOAD_BYTES } from "@/features/leads-import/limits";
import { BodyTooLarge, readBodyCapped } from "@/lib/cappedBody";
import { isSameOriginPost } from "@/lib/sameOrigin";
import { createClient } from "@/lib/supabase/server";

/**
 * POST /app/enquiries/import/upload  (multipart/form-data: file, step = analyze | preview | confirm, mapping as JSON for the last two)
 * The CSV import of enquiries. It is a route handler, not a Server Action, so the framework's default Server Action body limit
 * (1 MB) applies everywhere again and the CSV has its own, stricter, rule here: at most MAX_BYTES (2 MB) of file.
 * Order: no session -> 401 plain text; not a same-origin browser request -> 403; not owner/manager -> 404 (crew get it from the
 * proxy first); then the size is checked before and while the body is read (413), then the same schemas, parser, plan and
 * import_leads call as ever (features/leads-import/service.ts). The answer is JSON { ok, data | error } like a Server Action's.
 * Nothing here logs: not the file, not a row, not an error message.
 */
const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const json = (status: number, body: unknown) => Response.json(body, { status, headers: HEADERS });
const plain = (status: number, text: string) => new Response(text, { status, headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
const TOO_BIG = { ok: false, error: "That file is too big (2 MB is the limit)." };
const BAD_UPLOAD = { ok: false, error: "Couldn't read the upload. Reload the page and try again." };

const stepSchema = z.enum(["analyze", "preview", "confirm"]);

export async function POST(request: Request) {
  try {
    const { data } = await (await createClient()).auth.getUser();
    if (!data.user) return plain(401, "Unauthorized");
    if (!isSameOriginPost(request.headers)) return plain(403, "Forbidden");
    const auth = await getActionContext(["owner", "manager"]);
    if (!auth.ok) return plain(404, "Not found");

    const type = request.headers.get("content-type") ?? "";
    if (!/^multipart\/form-data;\s*boundary=/i.test(type)) return json(415, BAD_UPLOAD);
    const declared = Number(request.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > MAX_UPLOAD_BYTES) return json(413, TOO_BIG); // before a byte is read

    let form: FormData;
    try {
      const body = await readBodyCapped(request, MAX_UPLOAD_BYTES); // also stops a body with no or a lying Content-Length
      form = await new Response(body as BodyInit, { headers: { "content-type": type } }).formData();
    } catch (e) {
      return e instanceof BodyTooLarge ? json(413, TOO_BIG) : json(400, BAD_UPLOAD);
    }

    const file = form.get("file");
    const step = stepSchema.safeParse(form.get("step"));
    if (!(file instanceof File) || !step.success) return json(400, BAD_UPLOAD);
    if (file.size > MAX_BYTES) return json(413, TOO_BIG);
    const csvText = await file.text();

    if (step.data === "analyze") return json(200, await analyzeCsvText({ csvText }));

    let mapping: unknown;
    try {
      mapping = JSON.parse(String(form.get("mapping") ?? ""));
    } catch {
      return json(400, BAD_UPLOAD);
    }
    // the service checks the mapping and the file text with the same zod schemas as before (previewSchema / confirmSchema)
    const input = { csvText, mapping } as Parameters<typeof previewImportText>[1];
    if (step.data === "preview") return json(200, await previewImportText(auth.ctx, input));
    return json(200, await confirmImportText(auth.ctx, { ...input, filename: file.name }));
  } catch {
    return json(500, { ok: false, error: "Couldn't import. Nothing was saved. Please try again." });
  }
}
