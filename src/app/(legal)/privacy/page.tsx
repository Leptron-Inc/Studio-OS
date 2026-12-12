import type { Metadata } from "next";
import { LEGAL, LegalDoc } from "@/features/legal/LegalDoc";
import { aiIntakeEnabled } from "@/lib/flags";

// Dynamic on purpose: the Content-Security-Policy nonce is made per request, so a page cannot be prerendered.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Studio OS collects, why, who processes it, and how to reach us.",
  alternates: { canonical: "/privacy" },
};

/** Written from what the product does today. Update it in the same change that adds a new data use. */
export default function PrivacyPage() {
  const ai = aiIntakeEnabled();
  return (
    <LegalDoc title="Privacy">
      <p>
        Studio OS is a tool for wedding photography and film studios. It is run by {LEGAL.company} ({LEGAL.address}). This page says what the
        product collects and why. Questions or requests: {LEGAL.email}.
      </p>

      <section>
        <h2>Who uses it, and whose data it holds</h2>
        <p>
          Studio staff (owners, managers and crew) sign in. Couples never create an account: they use links a studio sends them. The studio decides
          what to put in Studio OS about its clients and team, and is responsible for that information. If a studio entered your details and you
          have a question about them, ask the studio first; you can also write to us.
        </p>
      </section>

      <section>
        <h2>What we collect</h2>
        <ul>
          <li><b>Studio staff:</b> name, email and profile picture from Google sign-in, and the role the studio gives you.</li>
          <li><b>Studio records:</b> what the studio enters: enquiries, clients, quotes, projects, events, crew and team details, payment records, expenses and deliverables.</li>
          <li><b>Couples:</b> what you type into a studio&apos;s enquiry form (name, phone, email, wedding date, city, message), and what you do on a quote or wedding page link, such as accepting a quote with your name or sending a request.</li>
          <li><b>Abuse protection:</b> to limit spam on public forms and links we keep a keyed hash of the visitor&apos;s IP address, never the address itself, for a short time.</li>
        </ul>
      </section>

      <section>
        <h2>Payments</h2>
        <p>
          Studio OS does not process payments. It shows UPI links and QR codes built from the studio&apos;s own UPI ID. The money goes from the payer
          to the studio directly, and the studio records what it has received. We do not see your bank or card details.
        </p>
      </section>

      {ai && (
        <section>
          <h2>Optional &ldquo;paste a chat&rdquo; feature</h2>
          <p>
            If a studio uses it, the text they paste is sent to Amazon Bedrock (AWS) to suggest enquiry fields. The studio reviews and saves the fields;
            nothing is saved or sent on to anyone automatically. We keep a count of uses to limit volume, not the text of the request.
          </p>
        </section>
      )}

      <section>
        <h2>Who processes the data</h2>
        <ul>
          <li><b>Supabase</b>: database, sign-in and file storage, in the Mumbai region (ap-south-1).</li>
          <li><b>Vercel</b>: hosting of the app.</li>
          <li><b>Google</b>: sign-in.</li>
          {ai && <li><b>Amazon Web Services (Bedrock)</b>: only for the optional feature above.</li>}
        </ul>
        <p>We do not sell personal data.</p>
      </section>

      <section>
        <h2>Cookies</h2>
        <p>We use cookies only to keep studio staff signed in. We do not use advertising cookies.</p>
      </section>

      <section>
        <h2>Access and deletion</h2>
        <p>To see, correct, export or delete personal data, write to {LEGAL.email}. For data a studio entered, we may need to involve the studio.</p>
      </section>

      <section>
        <h2>Changes</h2>
        <p>We will update this page when the product changes how it handles data. The date at the top shows the latest version.</p>
      </section>
    </LegalDoc>
  );
}
