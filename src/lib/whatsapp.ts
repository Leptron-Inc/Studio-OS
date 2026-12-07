/**
 * WhatsApp message templates (PRD §13). Each returns a wa.me URL with the
 * message prefilled, or null when the person has no usable phone number.
 * Short, friendly, Hinglish-friendly; editable in Settings later.
 */
import { formatDate } from "./dates.ts";
import { formatMoney } from "./money.ts";
import { waDigits } from "./phone.ts";

type Phone = string | null | undefined;

/** wa.me link. phone must be E.164 (+919820012345); text is optional. */
export function waLink(phone: Phone, text?: string): string | null {
  const digits = waDigits(phone);
  if (!digits) return null;
  return text ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : `https://wa.me/${digits}`;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const lines = (...parts: (string | null | false | undefined)[]) => parts.filter(Boolean).join("\n");

type StudioRef = { name: string };
type Person = { name: string; phone: Phone };

/** Studio → couple, right after an enquiry. */
export function leadIntro(lead: Person & { wedding_date?: string | null }, studio: StudioRef) {
  return waLink(
    lead.phone,
    lines(
      `Hi ${firstName(lead.name)}, namaste! 🙏`,
      `Thank you for your enquiry with ${studio.name}${
        lead.wedding_date ? ` for your wedding on ${formatDate(lead.wedding_date)}` : ""
      }.`,
      "Could you share your event dates, venues and city? We'll send you a quote shortly.",
    ),
  );
}

/** Studio → couple: the quote link. */
export function sendQuote(client: Person, studio: StudioRef, quoteUrl: string) {
  return waLink(
    client.phone,
    lines(
      `Hi ${firstName(client.name)}, here is your quote from ${studio.name}:`,
      quoteUrl,
      "You can accept it and pay the advance right from this link. Any changes? Just reply here.",
    ),
  );
}

/** Studio → couple: an instalment is due. `balance` is what is still unpaid on it (not the full amount). */
export function paymentReminder(
  client: Person,
  payment: { name: string; balance: number; due_date: string | null },
  upiUrl: string | null,
  portalUrl: string | null,
) {
  return waLink(
    client.phone,
    lines(
      `Hi ${firstName(client.name)}, a gentle reminder 🙏`,
      `${payment.name}: ${formatMoney(payment.balance)} pending${
        payment.due_date ? `, due on ${formatDate(payment.due_date)}` : ""
      }.`,
      upiUrl && `Pay by UPI: ${upiUrl}`,
      portalUrl && `All payments and details: ${portalUrl}`,
      "Please share the screenshot here once paid. Thank you!",
    ),
  );
}

/** Studio → crew member: where and when. */
export function callSheet(
  member: Person,
  event: {
    name: string;
    date: string | null;
    call_time?: string | null;
    venue?: string | null;
    city?: string | null;
  },
  project: { name: string; contact?: string | null },
  studio: StudioRef,
) {
  const place = [event.venue, event.city].filter(Boolean).join(", ");
  return waLink(
    member.phone,
    lines(
      `Hi ${firstName(member.name)}, call sheet from ${studio.name}:`,
      `📸 ${project.name} · ${event.name}`,
      `📅 ${formatDate(event.date)}${event.call_time ? `, call time ${event.call_time.slice(0, 5)}` : ""}`,
      place && `📍 ${place}`,
      place && `Map: https://maps.google.com/?q=${encodeURIComponent(place)}`,
      project.contact && `Contact: ${project.contact}`,
      "Please reply 👍 to confirm.",
    ),
  );
}

/** Studio → couple: something is ready to view. */
export function deliverableReady(client: Person, deliverable: { name: string }, portalUrl: string) {
  return waLink(
    client.phone,
    lines(
      `Hi ${firstName(client.name)}! Your ${deliverable.name} is ready 🎉`,
      `View it here: ${portalUrl}`,
    ),
  );
}

/** Studio → couple, from the project page: a friendly check-in about their booking. */
export function projectHello(client: Person, studio: StudioRef, next?: { name: string; date: string | null } | null) {
  return waLink(
    client.phone,
    lines(
      `Hi ${firstName(client.name)}, this is ${studio.name} 🙏`,
      next?.date ? `Looking forward to your ${next.name} on ${formatDate(next.date)}!` : "Thank you for booking with us!",
      "Let us know if anything changes or if you have any questions.",
    ),
  );
}

/** Studio → couple: their client portal. */
export function portalLink(client: Person, portalUrl: string) {
  return waLink(
    client.phone,
    lines(
      `Hi ${firstName(client.name)}, here is your wedding page:`,
      portalUrl,
      "Your schedule, payments and photos/films will all be here.",
    ),
  );
}

/** Couple → studio, from the public enquiry form's success screen. */
export function enquiryToStudio(
  studio: StudioRef & { whatsapp: Phone },
  enquiry: { name: string; wedding_date?: string | null },
) {
  return waLink(
    studio.whatsapp,
    lines(
      `Hi ${studio.name}, I'm ${enquiry.name.trim()}.`,
      `I just sent an enquiry${
        enquiry.wedding_date ? ` for my wedding on ${formatDate(enquiry.wedding_date)}` : ""
      }. Looking forward to hearing from you!`,
    ),
  );
}

/** Couple → studio, from the quote page (questions, or an expired quote). */
export function quoteQuestionToStudio(
  studio: StudioRef & { whatsapp: Phone },
  quote: { title: string; client_name?: string | null },
  expired = false,
) {
  return waLink(
    studio.whatsapp,
    lines(
      `Hi ${studio.name}${quote.client_name ? `, this is ${quote.client_name.trim()}` : ""}.`,
      expired
        ? `Our quote "${quote.title}" has expired. Could you send us an updated one?`
        : `I have a question about our quote "${quote.title}".`,
    ),
  );
}

/** Couple → studio, after booking: share the payment screenshot (or ask for payment details). */
export function paymentScreenshotToStudio(
  studio: StudioRef & { whatsapp: Phone },
  booking: { title: string; client_name?: string | null; amount: number },
  hasUpi: boolean,
) {
  return waLink(
    studio.whatsapp,
    lines(
      `Hi ${studio.name}${booking.client_name ? `, this is ${booking.client_name.trim()}` : ""}.`,
      `We just accepted "${booking.title}" 🎉`,
      hasUpi
        ? `Sharing the screenshot of the advance payment of ${formatMoney(booking.amount)}.`
        : `How can we pay the advance of ${formatMoney(booking.amount)}?`,
    ),
  );
}

/** Couple → studio, from the client portal: the screenshot of an instalment they paid (or ask how to pay). */
export function portalPaymentToStudio(
  studio: StudioRef & { whatsapp: Phone },
  p: { project: string; client_name?: string | null; instalment: string; amount: number },
  hasUpi: boolean,
) {
  return waLink(
    studio.whatsapp,
    lines(
      `Hi ${studio.name}${p.client_name ? `, this is ${p.client_name.trim()}` : ""}.`,
      hasUpi
        ? `Sharing the screenshot of the ${p.instalment} payment of ${formatMoney(p.amount)} for "${p.project}".`
        : `How can we pay the ${p.instalment} of ${formatMoney(p.amount)} for "${p.project}"?`,
    ),
  );
}

/** Couple → studio, from the client portal footer. */
export function portalHelloToStudio(studio: StudioRef & { whatsapp: Phone }, p: { project: string; client_name?: string | null }) {
  return waLink(
    studio.whatsapp,
    lines(`Hi ${studio.name}${p.client_name ? `, this is ${p.client_name.trim()}` : ""}.`, `A question about "${p.project}":`),
  );
}
