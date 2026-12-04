import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // The proxy sends users without a studio on to /onboarding.
      return NextResponse.redirect(`${origin}/app`);
    }
  }
  return NextResponse.redirect(`${origin}/login?error=auth`);
}
