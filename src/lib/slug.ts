/** Same rule as the studios.slug check constraint. */
export const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{2,40}$/;

/** "Shutter Stories Studio!" → "shutter-stories-studio" */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 41)
    .replace(/-+$/, "");
}

/** Public base URL of the app, e.g. https://studio-os.in (no trailing slash). */
export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

/** "studio-os.in" — the host shown next to the slug field. */
export function appHost(): string {
  return appUrl().replace(/^https?:\/\//, "");
}

export function enquiryFormUrl(slug: string): string {
  return `${appUrl()}/e/${slug}`;
}
