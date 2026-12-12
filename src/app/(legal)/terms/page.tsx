import type { Metadata } from "next";
import { LEGAL, LegalDoc } from "@/features/legal/LegalDoc";

// Dynamic on purpose: the Content-Security-Policy nonce is made per request, so a page cannot be prerendered.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Terms",
  description: "The terms for using Studio OS.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalDoc title="Terms">
      <p>
        These terms cover your use of Studio OS, run by {LEGAL.company} ({LEGAL.address}). By signing in you agree to them. Questions: {LEGAL.email}.
      </p>

      <section>
        <h2>What Studio OS is</h2>
        <p>
          A tool to run a wedding photography or film studio: enquiries, quotes, bookings, crew and event scheduling, post-production tracking, a
          client page, and payment records. Pricing and plans are shown on our website; this app does not take payments for the service.
        </p>
      </section>

      <section>
        <h2>Your account</h2>
        <ul>
          <li>You sign in with Google. Keep your Google account secure; you are responsible for what is done under it.</li>
          <li>A studio owner decides who else joins the studio and what role they have.</li>
        </ul>
      </section>

      <section>
        <h2>Your data and your clients&apos; data</h2>
        <ul>
          <li>The records you enter belong to you. We use them to run the service for you.</li>
          <li>You are responsible for what you enter, and for having your clients&apos; permission to store their details and to contact them, for example on WhatsApp.</li>
          <li>See the <a href="/privacy" className="text-primary hover:underline">Privacy</a> page for what we collect and who processes it.</li>
        </ul>
      </section>

      <section>
        <h2>Payments</h2>
        <p>
          Studio OS does not handle or hold money. UPI links and QR codes it shows pay your studio directly. You record what you receive. Check amounts
          and payees before you send a link to a client.
        </p>
      </section>

      <section>
        <h2>Use it properly</h2>
        <ul>
          <li>Do not try to access another studio&apos;s data, disrupt the service, or use it to send spam.</li>
          <li>Links we generate for couples are private to whoever you send them to. Switch a client page off or reset its link if one is shared by mistake.</li>
        </ul>
      </section>

      <section>
        <h2>Availability and changes</h2>
        <p>
          We work to keep the service running, but it is provided as it is and may have interruptions or errors. Features can change. Keep your own
          copy of anything you cannot lose; you can export lists as CSV.
        </p>
      </section>

      <section>
        <h2>Ending use</h2>
        <p>You can stop using Studio OS at any time. We may suspend an account that breaks these terms. Write to {LEGAL.email} to close an account or ask for your data.</p>
      </section>

      <section>
        <h2>Governing law</h2>
        <p>{LEGAL.jurisdiction}</p>
      </section>
    </LegalDoc>
  );
}
