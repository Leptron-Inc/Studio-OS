# Studio OS: content pack for the Leptron website

For the separate Leptron site. This app has no landing or pricing page of its own (`/` redirects to sign-in).
Everything below is written from what the product does today. **[Brackets] are for you to fill in.**
Screenshots are of the fake demo studio only (made with `node scripts/marketing-shots.ts`, local stack only).

Do not describe AI intake ("Paste a chat") as available anywhere in this copy. It is deferred to v2; the only mention is the one line under **Upcoming** below.

---

## Headline

**Run your wedding studio from one link, not 40 WhatsApp groups.**

Sub-line: From the first enquiry to the final payment: quotes, bookings, crew, edits and your clients' payments, in one place that works on your phone.

Primary button: **Start free** (links to the app sign-in). Secondary: **See pricing**.

---

## Three features

### 1. Quote, accept and pay the advance from one link
Send your couple one link. They read the quote, accept it with their name and pay the advance by UPI, without making an account. You see the booking the moment they accept. Studio OS never holds the money; it goes straight to your UPI ID.
*Screenshot: `screenshots/quote-link-390.png`, `screenshots/quote-link-1440.png`*

### 2. A crew calendar that warns you before you double-book
Every event shows how many crew are assigned. If someone is booked on two events at the same time, the calendar turns red and tells you, before the day, not on it. Your crew see only their own schedule on their phone, never money.
*Screenshot: `screenshots/crew-calendar-1440.png`, `screenshots/crew-calendar-390.png`*

### 3. A wedding page for your clients
Each booked wedding gets a private page: their payment schedule with a UPI button, event dates and venues, finished photos and films as you release them, and a form to ask you for something. You can switch it off, or reset its link, whenever you like.
*Screenshot: `screenshots/client-portal-390.png`, `screenshots/client-portal-1440.png`*

### Also (short list for the page)
- One-tap WhatsApp on every person: enquiry replies, quote links, payment reminders, crew call sheets. Messages are pre-written; you press send.
- Enquiries, projects, post-production tracking, client requests and finances with CSV export, on one dashboard.
- A sample wedding you can load in one click to look around, and remove just as easily.
- CSV import for your existing enquiries *(include this line once CSV import is live in production)*.

Dashboard: `screenshots/dashboard-1440.png`, `screenshots/dashboard-390.png`. Enquiries board: `screenshots/enquiries-board-1440.png`, `screenshots/enquiries-board-390.png`.

## Upcoming

- **Paste a chat:** paste a WhatsApp conversation and get the enquiry filled in. Coming soon.

---

## Pricing (display only: no billing in the app)

| | **Free** | **Founding Pro** | **Studio** |
|---|---|---|---|
| Price | ₹0 | ₹4,999 / year | ₹9,999 / year |
| Who it's for | [fill in] | [fill in] | [fill in] |
| Includes | [Free plan contents: fill in] | [fill in] | [fill in] |

**Founding offer:** [the offer's facts, fill in: how many studios, price lock terms, deadline. Don't publish a number you can't honour.]

Buttons: Free → **Start free** (app sign-in). Founding Pro and Studio → **Contact us**.

Contact: WhatsApp [contact number], email [contact email].

Note: the app does not enforce plans or take payment for them. Anything you promise per plan has to be honoured by hand for now.

---

## FAQ

**Do my couples need an account?**
No. They open the link you send. Nothing to install or sign up for.

**How do couples pay?**
By UPI, straight to your UPI ID. Studio OS shows a pay button and QR code and doesn't hold or move money. You record what you receive.

**Does it send WhatsApp messages for me?**
No. It opens WhatsApp with the message already written; you press send. Automatic sending is not part of the product today.

**Can my crew see what clients pay?**
No. Crew sign in to see their own events and deliverables. Money pages are closed to them.

**Does it work on a phone?**
Yes. The couple's pages and the crew's schedule are built for phones first; the studio app works on both.

**What if two events clash for one crew member?**
The calendar and crew tab flag it in red before you confirm the assignment. You can still go ahead if you choose.

**Where is my data kept?**
In a database in Mumbai (Supabase, ap-south-1). See the Privacy page.

**Can I try it without typing my own data in?**
Yes. Load the sample wedding from the dashboard, look around, and remove it in one click.

**Can I bring in my existing enquiries?**
*(Use once CSV import is live.)* Yes: upload a CSV of enquiries, check the preview, and import. An import can be undone within 7 days if nothing in it has been worked on.

**What does it cost?**
See the pricing table. [Add the billing details you want to state.]

**Who do I contact?**
[contact email] / [contact number].

---

## Page facts to double-check before publishing
- Legal pages live at `/privacy` and `/terms` in the app. Fill the [brackets] in `src/features/legal/LegalDoc.tsx` first.
- Link "Start free" to `https://sos.leptron.in/login`.
- Screenshots show the demo studio's fake names. Check nothing in them should be replaced.
