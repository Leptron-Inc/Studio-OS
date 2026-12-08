/**
 * Studio pages that show money (or, like the enquiry import, are owner/manager only because leads are money data). Crew get a real HTTP 404 for these from the proxy, before any byte
 * is streamed (a notFound() inside a streaming page still answers 200). The pages and RLS check too.
 * No imports, so `node --test` runs it as is.
 */
const PROJECT_MONEY = /^\/app\/projects\/[^/]+\/(payments|expenses)(\/|$)/;

export function isMoneyPath(pathname: string): boolean {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return p === "/app/finances" || p.startsWith("/app/finances/") || p === "/app/enquiries/import" || PROJECT_MONEY.test(p);
}
