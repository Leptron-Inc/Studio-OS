import { z } from "zod";
import { getQuotePdfData } from "@/features/quotes/pdf/data";
import { renderQuotePdf } from "@/features/quotes/pdf/QuotePdf";
import { getActionContext } from "@/features/studio/auth";

/** Quote PDF download. Owner/manager only (crew get a 404); data is read through RLS for their studio. */
export async function GET(_req: Request, ctx: RouteContext<"/app/quotes/[id]/pdf">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return new Response("Not found", { status: 404 });

  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return new Response("Not found", { status: 404 }); // crew (and anyone else not allowed) get what a missing quote gets

  const data = await getQuotePdfData(auth.ctx.supabase, auth.ctx.studioId, id);
  if (!data) return new Response("Not found", { status: 404 });

  const pdf = await renderQuotePdf(data);
  const name = `Quote - ${data.title}`.replace(/[\\/:*?"<>|\r\n]+/g, " ").trim().slice(0, 100);
  const ascii = name.replace(/[^\x20-\x7e]/g, "_");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${ascii}.pdf"; filename*=UTF-8''${encodeURIComponent(name)}.pdf`,
      "Cache-Control": "private, no-store",
    },
  });
}
