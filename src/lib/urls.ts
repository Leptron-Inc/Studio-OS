/**
 * Public links we send to couples. Always built from NEXT_PUBLIC_APP_URL (never the
 * request host), so a link copied on a preview deploy or localhost is still the one
 * configured for the studio's clients.
 */
export function appUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.origin;
  } catch {
    return null;
  }
}

/** /q/<token>, or null if NEXT_PUBLIC_APP_URL isn't configured. */
export function quoteUrl(token: string): string | null {
  const base = appUrl();
  return base ? `${base}/q/${encodeURIComponent(token)}` : null;
}

/** /p/<token> (the client portal), or null if NEXT_PUBLIC_APP_URL isn't configured. */
export function portalUrl(token: string): string | null {
  const base = appUrl();
  return base ? `${base}/p/${encodeURIComponent(token)}` : null;
}
