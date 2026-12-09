/**
 * The honeypot of the public enquiry form and of the client-portal request form. Pure (no imports), so node:test loads it as is.
 *
 * The trap field is called `hp_ref`. Until the rename it was `company`, and a page cached in a browser or by a CDN
 * during a deploy still posts `company`, so BOTH names count as the trap on the server. An empty value on either is
 * normal; anything typed in either means a bot.
 * The old name is also the one browsers and password managers try to autofill ("Company"), which is why it was
 * renamed: an autofilled real visitor would have been dropped as a bot without any message.
 */
export const HONEYPOT_FIELD = "hp_ref";
/** The pre-rename name, still accepted from cached pages. Remove after a few weeks. */
export const LEGACY_HONEYPOT_FIELD = "company";

export function honeypotTripped(v: { hp_ref?: string; company?: string }): boolean {
  return (v.hp_ref ?? "") !== "" || (v.company ?? "") !== "";
}
