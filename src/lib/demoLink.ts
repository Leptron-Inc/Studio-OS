/**
 * Local-only demo sign-in link (`npm run demo:link`). The route /auth/demo is inert everywhere
 * except a dev server started by `npm run demo:dev` against the local Supabase stack:
 * it needs NODE_ENV != production, DEMO_LINK=1 (only demo:dev sets it) and a local Supabase URL.
 */
type Env = { NODE_ENV?: string; DEMO_LINK?: string; NEXT_PUBLIC_SUPABASE_URL?: string };

function isLocalUrl(url: string | undefined): boolean {
  try {
    const u = new URL(url ?? "");
    return (u.protocol === "http:" || u.protocol === "https:") && !u.username && !u.password && (u.hostname === "127.0.0.1" || u.hostname === "localhost");
  } catch {
    return false;
  }
}

export function demoLinkEnabled(env: Env): boolean {
  return env.NODE_ENV !== "production" && env.DEMO_LINK === "1" && isLocalUrl(env.NEXT_PUBLIC_SUPABASE_URL);
}
