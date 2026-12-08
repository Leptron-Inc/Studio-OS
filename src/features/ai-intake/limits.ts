/** AI intake limits. No imports, so `node --test` runs it as is. */
export const PASTE_MAX = 8000;
export const MODEL_TIMEOUT_MS = 15_000;
export const MODEL_MAX_OUTPUT_CHARS = 20_000;
/** The toast for every failure (API down, rate limit, bad output, flag off). */
export const FALLBACK_TOAST = "Couldn't read the chat, fill it in by hand.";
