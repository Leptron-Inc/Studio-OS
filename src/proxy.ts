import { NextResponse, type NextRequest } from "next/server";
import { isCrewBlockedPath } from "@/lib/crewBlockedPaths";
import { isDocumentPath, reportOnlyCsp } from "@/lib/securityHeaders";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * Routing:
 *  no session            -> /login   (for /app and /onboarding)
 *  session, no studio    -> /onboarding
 *  session + studio      -> /app     (from /login)
 * Public pages (/, /pricing, /e, /q, /p, /auth, /api) pass through untouched.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Content-Security-Policy-Report-Only with a fresh nonce for every page (never enforced here; see src/lib/securityHeaders.ts).
  // Next reads the nonce from the request's CSP header and puts it on its own inline scripts; x-nonce carries the same value for
  // the root layout (production on Vercel did not apply the CSP request header alone).
  const nonce = btoa(crypto.randomUUID());
  const csp = isDocumentPath(pathname)
    ? reportOnlyCsp({ nonce, supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL, dev: process.env.NODE_ENV !== "production" })
    : null;
  const { supabase, user, response: plain } = await updateSession(request, csp ? { "content-security-policy": csp, "content-security-policy-report-only": csp, "x-nonce": nonce } : {});
  const response = () => {
    const res = plain();
    if (csp) res.headers.set("Content-Security-Policy-Report-Only", csp);
    return res;
  };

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

  // The import upload is called by fetch(): a signed-out call gets a plain 401 (the route says the same), not a redirect to /login.
  if (!user && pathname === "/app/enquiries/import/upload") {
    return new NextResponse("Unauthorized", { status: 401, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });
  }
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
    // A page view gets the app's not-found page (the same one a missing page shows); anything else (a POST of a form, a Server
    // Action or the CSV upload) gets a bare 404 and never reaches the page or route.
    const res = request.method === "GET" || request.method === "HEAD"
      ? NextResponse.rewrite(new URL("/app/not-found-for-crew", request.url), {
          status: 404,
          // the rewritten request needs the nonce header too, or Next cannot put the nonce on its scripts
          request: { headers: withCsp(request.headers, csp, nonce) },
          ...(csp ? { headers: { "Content-Security-Policy-Report-Only": csp } } : {}),
        })
      : new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });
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

function withCsp(source: Headers, csp: string | null, nonce: string): Headers {
  const headers = new Headers(source);
  if (csp) {
    headers.set("content-security-policy", csp);
    headers.set("content-security-policy-report-only", csp);
    headers.set("x-nonce", nonce);
  }
  return headers;
}
