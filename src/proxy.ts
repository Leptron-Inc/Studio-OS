import { NextResponse, type NextRequest } from "next/server";
import { isCrewBlockedPath } from "@/lib/crewBlockedPaths";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * Routing:
 *  no session            -> /login   (for /app and /onboarding)
 *  session, no studio    -> /onboarding
 *  session + studio      -> /app     (from /login)
 * Public pages (/, /pricing, /e, /q, /p, /auth, /api) pass through untouched.
 */
export async function proxy(request: NextRequest) {
  const { supabase, user, response } = await updateSession(request);
  const { pathname } = request.nextUrl;

  const isApp = pathname === "/app" || pathname.startsWith("/app/");
  const isOnboarding = pathname === "/onboarding" || pathname.startsWith("/onboarding/");
  const isLogin = pathname === "/login";

  if (!isApp && !isOnboarding && !isLogin) return response();

  const redirect = (to: string) => {
    const res = NextResponse.redirect(new URL(to, request.url));
    // keep refreshed auth cookies on the redirect
    response().cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };

  if (!user) return isLogin ? response() : redirect("/login");

  const { data: membership } = await supabase
    .from("studio_members")
    .select("id, role")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })  // same studio getCurrentStudio() picks
    .limit(1)
    .maybeSingle();
  const hasStudio = !!membership;

  if (isLogin) return redirect(hasStudio ? "/app" : "/onboarding");
  if (isApp && !hasStudio) return redirect("/onboarding");
  // Crew never see money, leads, quotes, team rates or settings: answer with a real 404 before the page starts streaming.
  // The reply is the same one a page that does not exist gets, so it does not say the page is there.
  if (isApp && membership?.role === "crew" && isCrewBlockedPath(pathname)) {
    const res = NextResponse.rewrite(new URL("/app/not-found-for-crew", request.url), { status: 404 });
    response().cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  }
  // /onboarding with a studio is allowed: step 2 (survey) runs after create_studio().
  return response();
}

export const config = {
  matcher: [
    // skip _next/static, _next/image, favicon and image files
    "/((?!_next/static|_next/image|favicon\.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
