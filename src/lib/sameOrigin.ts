/**
 * Same-origin check for a POST route handler (Server Actions get the framework's own Origin check; route handlers do not).
 * Both must hold: the browser says the request is `Sec-Fetch-Site: same-origin`, and `Origin` is this host. A missing header fails,
 * so a request from a script, another site or an old browser that sends neither is refused. No imports, so `node --test` runs it.
 */
export function isSameOriginPost(headers: Pick<Headers, "get">): boolean {
  if (headers.get("sec-fetch-site") !== "same-origin") return false;
  const origin = headers.get("origin");
  const host = headers.get("host") ?? headers.get("x-forwarded-host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
