export const REQUEST_CATEGORIES = ["photos", "video", "album", "other"] as const;
export type RequestCategory = (typeof REQUEST_CATEGORIES)[number];
export const REQUEST_CATEGORY_LABELS: Record<RequestCategory, string> = { photos: "Photos", video: "Video", album: "Album", other: "Other" };
export const REQUEST_SOURCE_LABELS = { portal: "Portal", studio: "Studio" } as const;
export const REQUEST_PAGE_SIZE = 50;
