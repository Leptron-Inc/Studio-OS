/**
 * Phone numbers are stored in E.164 (+919820012345). Default country: India.
 * Accepts "98200 12345", "09820012345", "919820012345", "+91 98200-12345",
 * or any other country written with a leading "+".
 */
export function toE164(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");

  if (raw.startsWith("+")) {
    return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
  }

  let local = digits;
  if (local.length === 11 && local.startsWith("0")) local = local.slice(1);
  if (local.length === 12 && local.startsWith("91")) local = local.slice(2);
  return /^[6-9]\d{9}$/.test(local) ? `+91${local}` : null;
}

/** "+919820012345" → "98200 12345" for inputs; other countries stay as-is. */
export function formatPhoneForInput(e164: string | null | undefined): string {
  if (!e164) return "";
  const m = /^\+91(\d{5})(\d{5})$/.exec(e164);
  return m ? `${m[1]} ${m[2]}` : e164;
}

/**
 * The number on every demo-wedding contact (leads, clients, crew). It is not a real number (a national
 * number of all zeros), so WhatsApp links are never built for it: the buttons show as disabled.
 */
export const DEMO_PHONE = "+910000000000";

/** "+919820012345" → "919820012345" (the form wa.me expects). Null if not E.164, or the demo number. */
export function waDigits(e164: string | null | undefined): string | null {
  return e164 && e164 !== DEMO_PHONE && /^\+[1-9]\d{7,14}$/.test(e164) ? e164.slice(1) : null;
}

/** Display: "+91 98200 12345"; other countries stay as stored. */
export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return "—";
  const m = /^\+91(\d{5})(\d{5})$/.exec(e164);
  return m ? `+91 ${m[1]} ${m[2]}` : e164;
}

/**
 * Search text → the digits to match against stored numbers.
 * "098200 12345" and "+91 98200 12345" both become "9820012345".
 */
export function phoneSearchDigits(input: string): string {
  let d = input.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  return d;
}
