import { NextResponse, type NextRequest } from "next/server";
import { getCurrentStudio } from "@/features/studio/queries";
import { byProjectCsv, companyCsv, transactionsCsv } from "@/features/finances/csv";
import { EXPORT_LIMIT, loadExport } from "@/features/finances/queries";
import { parseCustom, parseRange } from "@/features/finances/ranges";
import { parseTab } from "@/features/finances/url";

/**
 * CSV of the tab being viewed, for the accountant. Owner/manager only: anyone else (crew, signed
 * out) gets a plain 404, with no hint that the route exists. Never cached. Cells that start with
 * = + - @ are neutralised by toCsv (spreadsheet formula injection). No phone numbers or emails.
 */
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

export async function GET(request: NextRequest) {
  let role: string;
  try {
    role = (await getCurrentStudio()).role;
  } catch {
    return new NextResponse("Not found", { status: 404, headers });
  }
  if (role === "crew") return new NextResponse("Not found", { status: 404, headers });

  const sp = request.nextUrl.searchParams;
  const tab = parseTab(sp.get("tab") ?? undefined);
  const custom = parseCustom(sp.get("from") ?? undefined, sp.get("to") ?? undefined);
  const range = parseRange(sp.get("range") ?? undefined);
  const data = await loadExport(tab, { range, custom });

  const body = data.tab === "projects" ? byProjectCsv(data.rows) : data.tab === "company" ? companyCsv(data.rows) : transactionsCsv(data.rows);
  const label = range === "custom" && custom ? `${custom.from}_to_${custom.to}` : range;
  return new NextResponse(body, {
    headers: {
      ...headers,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="finances-${tab}-${label}.csv"`,
      ...(data.truncated ? { "X-Export-Truncated": `first ${EXPORT_LIMIT} rows` } : {}),
    },
  });
}
