/** Logo upload rules, shared by the browser upload and the server action. */
export const STUDIO_ASSETS_BUCKET = "studio-assets";
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;

const LOGO_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export const LOGO_ACCEPT = Object.keys(LOGO_TYPES).join(",");

/** Returns an error message, or null when the file is fine. */
export function checkLogoFile(file: File): string | null {
  if (!LOGO_TYPES[file.type]) return "Logo must be a PNG, JPG or WebP image.";
  if (file.size > LOGO_MAX_BYTES) return "Logo must be under 2 MB.";
  return null;
}

/** studio-assets/<studio_id>/logo.<ext> */
export function logoPath(studioId: string, file: File): string {
  return `${studioId}/logo.${LOGO_TYPES[file.type] ?? "png"}`;
}

/** Only paths we would have generated for this studio. */
export function isLogoPathFor(studioId: string, path: string): boolean {
  return new RegExp(`^${studioId}/logo\\.(png|jpg|webp)$`).test(path);
}
