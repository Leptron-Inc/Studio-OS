/** Turns the database's deliberate messages into sentences for the user. No imports (node --test). */
import { formatMoney } from "../../../lib/money.ts";

const GENERIC = "Something went wrong. Please try again.";

export function friendlyMoneyError(message: string, fallback: string = GENERIC): string {
  let m = /over balance: (\d+)/.exec(message);
  if (m) return Number(m[1]) === 0 ? "This instalment is already fully paid." : `Only ${formatMoney(Number(m[1]))} is left on this instalment.`;
  m = /schedule total mismatch: expected (\d+) got (\d+)/.exec(message);
  if (m) return `The schedule must total ${formatMoney(Number(m[1]))}; it adds up to ${formatMoney(Number(m[2]))}.`;
  m = /instalment has receipts: (.+)/.exec(message);
  if (m) return `"${m[1]}" has payment history and can't be removed. Keep it and change its amount instead.`;
  m = /below received: (.+)/.exec(message);
  if (m) return `"${m[1]}" has more than that already received. Void a receipt first or raise the amount.`;
  const known: [RegExp, string][] = [
    [/in the future/, "The received date can't be in the future."],
    [/is waived/, "This instalment is waived."],
    [/different receipt/, "That receipt was already saved with other details. Close this and try again."],
    [/give a reason/, "Give a short reason (3 to 200 characters)."],
    [/(payment|receipt|project) not found/, "Couldn't find that. Refresh the page and try again."],
    [/whole rupees/, "Use whole rupees only."],
    [/choose how the money/, "Choose how the money was received."],
  ];
  return known.find(([re]) => re.test(message))?.[1] ?? fallback;
}
