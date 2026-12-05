/**
 * UPI deep links (CLAUDE.md): upi://pay?pa=<upi_id>&pn=<payee_name>&am=<amount>&cu=INR&tn=<note>
 * Params are percent-encoded with encodeURIComponent (spaces as %20; some UPI apps
 * show "+" literally). Amount is whole rupees written with 2 decimals ("50000.00").
 * No imports, so `node --test` runs it as is.
 */

/** Same rule as the Settings form (UPI_PATTERN in features/settings/schemas.ts). */
const UPI_ID = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.]{1,63}$/;

export type UpiPayee = { upi_id: string | null | undefined; upi_payee_name: string | null | undefined };

/** null when the studio hasn't set a valid UPI ID and payee name, or the amount isn't payable. */
export function upiLink(payee: UpiPayee, amount: number, note: string): string | null {
  const pa = payee.upi_id?.trim() ?? "";
  const pn = payee.upi_payee_name?.trim() ?? "";
  if (!UPI_ID.test(pa) || pn === "") return null;
  if (!Number.isSafeInteger(amount) || amount <= 0) return null;

  // UPI notes are short in most apps; keep it readable and plain.
  const tn = note.replace(/\s+/g, " ").trim().slice(0, 60);
  const params: [string, string][] = [
    ["pa", pa],
    ["pn", pn.slice(0, 99)],
    ["am", amount.toFixed(2)],
    ["cu", "INR"],
  ];
  if (tn) params.push(["tn", tn]);
  return `upi://pay?${params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")}`;
}
