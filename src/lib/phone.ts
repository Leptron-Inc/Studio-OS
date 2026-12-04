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
