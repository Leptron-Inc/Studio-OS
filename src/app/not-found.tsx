import { connection } from "next/server";

/**
 * The 404 for any URL no page matches, and the page the proxy's crew 404 rewrite lands on (src/proxy.ts), so a page crew may not
 * open looks exactly like a page that does not exist. Dynamic on purpose: a statically built not-found page cannot carry the
 * request's CSP nonce on its scripts.
 */
export default async function NotFound() {
  await connection();
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-2 text-center">
      <h1 className="text-2xl font-semibold">404</h1>
      <h2 className="text-sm text-muted-foreground">This page could not be found.</h2>
    </div>
  );
}
