/**
 * Cleaning for text that came out of the model. The form renders text through React (escaped), but the text
 * is also stored and later shown in other places, so it is cleaned here: control characters, invisible
 * direction/zero-width characters and anything that looks like an HTML tag are removed. No imports.
 */
// C0 and C1 control characters except tab and newline (handled below)
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
// zero-width, bidi override/isolate, BOM, soft hyphen, line/paragraph separators
const INVISIBLE = /[\u00AD\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF]/g;

export type Cleaned = { text: string; truncated: boolean };

export function cleanText(input: string, max: number, multiline = false): Cleaned {
  let s = input.normalize("NFC").replace(CONTROL, "").replace(INVISIBLE, "");
  // remove tags until none are left (so "<<b>script>" can't rebuild one), then any stray angle brackets
  for (let i = 0; i < 5 && /<[^>]*>/.test(s); i++) s = s.replace(/<[^>]*>/g, "");
  s = s.replace(/[<>]/g, "");
  s = multiline ? s.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n") : s.replace(/\s+/g, " ");
  s = s.trim();
  return s.length > max ? { text: s.slice(0, max).trimEnd(), truncated: true } : { text: s, truncated: false };
}

/** Pasted chat before it is sent to the model: control and invisible characters out, length is capped by the caller. */
export function cleanPaste(input: string): string {
  return input.normalize("NFC").replace(CONTROL, "").replace(INVISIBLE, "").replace(/\r\n?/g, "\n").trim();
}
