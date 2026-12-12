import { NextResponse, type NextRequest } from "next/server";
import { demoLinkEnabled } from "@/lib/demoLink";
import { createClient } from "@/lib/supabase/server";

/** Local demo only: redeems the one-time token printed by `npm run demo:link`. A plain 404 anywhere else. */
export async function GET(request: NextRequest) {
  if (!demoLinkEnabled(process.env)) return new NextResponse(null, { status: 404 });
  const { origin, searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  if (tokenHash) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" });
    if (!error) return NextResponse.redirect(`${origin}/app`);
  }
  return NextResponse.redirect(`${origin}/login?error=auth`);
}
