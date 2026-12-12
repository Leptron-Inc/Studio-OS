/** Import caps. The database enforces the row cap too (import_leads takes 1 to 1000 rows). */
export const MAX_BYTES = 2 * 1024 * 1024;
/** What the upload route reads at most: the file plus the multipart envelope (boundaries, field names, the column choices). */
export const MAX_UPLOAD_BYTES = MAX_BYTES + 64 * 1024;
export const MAX_ROWS = 1000;
export const MAX_COLUMNS = 25;
/** How many problem rows the preview lists in full (the counts always cover all of them). */
export const PREVIEW_LIST_LIMIT = 100;
/** An import can be undone this long, if nothing in it has been worked on. */
export const UNDO_DAYS = 7;
