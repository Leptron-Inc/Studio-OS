/**
 * Studio pages that crew must never open: money pages, and pages that are owner/manager only because they hold leads, quotes,
 * rates or studio settings. Crew get a real HTTP 404 for these from the proxy, before any byte is streamed (a notFound() inside
 * a streaming page still answers 200). The pages (requireRole -> notFound()) and RLS check too.
 * No imports, so `node --test` runs it as is.
 */
const PROJECT_MONEY = /^\/app\/projects\/[^/]+\/(payments|expenses|notes)(\/|$)/;

/** Each entry blocks itself and everything below it (never a look-alike such as /app/team-up). */
const BLOCKED_PREFIXES = [
  "/app/finances", // pages and /export
  "/app/enquiries", // list, [id], import, import/upload
  "/app/quotes", // [id], [id]/pdf
  "/app/team",
  "/app/settings", // every tab, packages/[id]
  "/app/projects/new",
  "/app/calendar/export",
];

/**
 * What Next.js would match: percent-escapes decoded, repeated slashes collapsed, "." and ".." resolved, trailing slash dropped.
 * A path that cannot be decoded is not a route Next serves, so it is treated as blocked (a 404 either way).
 */
function normalize(pathname: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const out: string[] = [];
  for (const seg of decoded.replace(/\\/g, "/").split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") out.pop();
    else out.push(seg);
  }
  return "/" + out.join("/");
}

export function isCrewBlockedPath(pathname: string): boolean {
  const p = normalize(pathname);
  if (p === null) return true;
  return BLOCKED_PREFIXES.some((x) => p === x || p.startsWith(x + "/")) || PROJECT_MONEY.test(p);
}
