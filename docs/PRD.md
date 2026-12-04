# Studio OS — v1 Product Spec (PRD)

Build order and copy-paste prompts: `docs/SESSIONS.md`. Rules and stack: `CLAUDE.md`. Database: `supabase/migrations/0001_init.sql`.

Legend: **[v1]** build now · **[v1.1]** after pilots start · **[later]** only if studios ask.

---

## 0. Routes

| Route | Who | What |
|---|---|---|
| `/` , `/pricing` | public | Landing + pricing |
| `/login` | public | Google sign-in |
| `/onboarding` | signed in, no studio | Create studio (2 steps) |
| `/app` | studio | Dashboard |
| `/app/enquiries`, `/app/enquiries/[id]` | owner/manager | Leads |
| `/app/quotes/[id]` | owner/manager | Quote builder |
| `/app/projects`, `/app/projects/[id]` | studio | Weddings |
| `/app/calendar` | studio | Crew calendar |
| `/app/post-production` | studio | All deliverables |
| `/app/requests` | studio | Client requests |
| `/app/team` | studio (write: owner/manager) | Roster |
| `/app/finances` | owner/manager | Money |
| `/app/settings/[tab]` | owner/manager | Studio, services, deliverables, packages, payments, team access |
| `/e/[slug]` | anyone | Public enquiry form |
| `/q/[token]` | the couple | Quote link: view, accept, pay advance |
| `/p/[token]` | the couple | Client portal |

Sidebar order: Dashboard · Enquiries · Projects · Calendar · Post-production · Client requests · Team · Finances · Settings. Crew sees: Dashboard (crew version), Projects, Calendar, Post-production, Client requests.

---

## 1. Auth + onboarding [v1]

**Login:** one button, "Continue with Google". After login: no studio → `/onboarding`; otherwise → `/app`.

**Onboarding step 1, "Your studio":** studio name*, studio link (slug, auto-filled from the name, checked live for availability, shows `yourapp.in/e/<slug>`), WhatsApp number* (+91 default), city*, logo (optional, uploads to `studio-assets/<studio_id>/logo.*`). Submit → `create_studio()` RPC, then update logo.

**Step 2, "Quick questions" (skippable):** team size, weddings per year, how did you hear about us. Save to `studios.survey`. Then set `onboarding_completed = true` → `/app`.

The RPC seeds default crew roles, services, deliverables and a 50/40/10 payment split, so the studio can send a quote in the first 5 minutes.

**Demo data:** a "Load demo wedding" button on the empty dashboard creates one complete sample wedding (lead → accepted quote → project with 3 events, crew, deliverables, payments). Mark it `name = '… (Demo)'` so it can be deleted in one click.

---

## 2. Dashboard [v1]

Answers "what needs me today?". Cards, each with "View all →":
- **Enquiries:** new this week, follow-ups due today, conversion % (last 30 days).
- **This week's events:** date, project, event, crew assigned x/y. Red dot if a slot is unassigned or clashes.
- **Payments:** overdue total (red) + list of the top 5 overdue with one-tap "Remind on WhatsApp"; due in next 7 days.
- **Post-production:** in progress / in review / overdue counts.
- **Client requests:** pending count.
- **This month:** received, balance due, profit (owner/manager only).

Empty state: "Load demo wedding" and "Add your first enquiry".
Crew version: only "My next events" (from `event_crew` where team_member.user_id = me) and "My deliverables".

---

## 3. Enquiries (leads) [v1]

**List:** columns received, name, phone (with WhatsApp icon), wedding date, city, source, status, next follow-up. Filters: status, source, date range. Search: name/phone/city. Buttons: **Add enquiry**, **Paste a chat (AI)**, Import CSV, Export CSV. Row click → detail drawer.

**Status flow:** new → contacted → quoted → won / lost (lost asks for a reason).

**Add enquiry form:** name*, partner name, phone*, email, wedding date, city, budget, source, events note, notes, follow-up date.

**AI intake ("Paste a chat"):** a textarea; the user pastes a WhatsApp conversation or message. A server action sends it to Claude on Bedrock with a strict JSON schema: `{name, partner_name, phone, email, city, wedding_date, events: [{name, date, venue}], budget, notes}`. Show the extracted fields in the normal form for review, with uncertain fields highlighted; nothing is saved until the user clicks Save. Store the original text in `raw_message`, source `ai_paste`. Validate the model output with zod; on failure, fall back to the empty form with the text in notes.

**Lead detail:** all fields, editable; activity (created, status changes); quotes for this lead; buttons: **WhatsApp** (template: intro + thanks for enquiring), **Create quote**, Mark lost.

**Public enquiry form `/e/[slug]`:** studio logo + name, fields: name*, phone*, email, wedding date, city, message. Calls `submit_enquiry()`. Success screen: "Thanks! {Studio} will WhatsApp you shortly." + button to open WhatsApp chat with the studio. Add a honeypot field and simple rate limiting (by IP in middleware) against spam. Settings shows the link + a copy button + a QR code to download.

---

## 4. Quotes [v1]

**Quote builder (`/app/quotes/[id]`), created from a lead:**
1. Title (default "{Name} Wedding"), valid until (default +14 days).
2. **Start from a package** (optional): applying it fills events and lines.
3. **Events:** add rows (name, date, venue, city, start/end time). Common names as quick chips: Haldi, Mehendi, Sangeet, Wedding, Reception, Pre-wedding.
4. **Crew per event:** for each event, add crew lines (crew role, qty, full/half day). Price from `crew_roles` rates, editable.
5. **Services** (LED screen, live streaming…) and **deliverables** (with spec, e.g. "500 photos", "4-5 min").
6. Totals: subtotal (sum of lines), discount, GST % (optional), **total** (editable override allowed, shown as "package price").
7. Payment plan preview from the studio's split (read-only here, edited in Settings).
8. Notes and terms (terms default from Settings).

Actions: **Save draft** · **Preview as client** · **Send** (sets status `sent`, `sent_at`; opens WhatsApp with the quote link prefilled; also copy link) · Download PDF · **Mark accepted manually** (calls `convert_quote_to_project`, for clients who confirm by phone).

Status chips on the lead and the quote: draft, sent, viewed (when `viewed_at` set), changes requested (show the client's message), accepted.

**Public quote page `/q/[token]` (mobile-first; this is a sales page):**
- Header: studio logo, name; "Prepared for {client}".
- Events timeline (date, name, venue), each with crew listed ("2 Candid Photographers").
- Deliverables list with specs.
- Total in big type; payment plan (Advance 50% on booking, 40% 7 days before first event, 10% 45 days after last event, each with the amount).
- Terms (collapsible).
- Two buttons: **Accept & book** and **Request changes**.
- Accept: a sheet asking "Type your full name to accept"; calls `accept_quote()`. Success screen: "You're booked! 🎉" + **Pay advance ₹X**: UPI button on mobile (`upi://pay…`), QR on desktop, plus the studio's WhatsApp to send the payment screenshot. Link to their client portal (`/p/{portal_token}`).
- Request changes: textarea → `request_quote_changes()`; confirmation screen.
- Already accepted → show the accepted state and the portal link. Expired → message + WhatsApp the studio.

---

## 5. Projects [v1]

**List:** project, type, client, first event date, status, payment status (paid / due / overdue badge), completeness (crew assigned x/y). Tabs: Active / Completed / Archived. Search + sort (date added, first event date). Buttons: New project (manual, without a quote), Import CSV, Export CSV.

**Project page (most-used screen), tabs or sections:**
- **Overview:** client card (name, phone with WhatsApp, email), status, total amount, next payment due, next event, **Client portal link** (copy + WhatsApp to client).
- **Events:** list; each event shows date, time, venue and its crew slots. Add/edit/delete events.
- **Crew:** per event, each slot → assign a team member (dropdown sorted: in-house first, then freelancers by priority). If the person already has another event that date → **red clash warning** inline (from `v_crew_clashes`), still allowed with confirm. "Send call sheet" → WhatsApp to each assigned person with date, call time, venue, maps link, contact.
- **Deliverables:** same table as post-production, filtered to this project.
- **Payments:** schedule (name, amount, due date, status, paid amount). **Mark received** (amount, date, method, reference), partial payments allowed. Overdue rows red. **Remind on WhatsApp** (template with amount, due date, UPI link). Edit schedule (add/remove/edit rows; must total the project amount, else show the difference).
- **Expenses & payouts:** expenses for this wedding; crew payouts (auto-suggest one row per assigned crew slot × rate; mark paid). **Profit** card: received − payouts − expenses (from `v_project_finance`).
- **Footage:** per event, per crew slot: storage location (e.g. "SSD 1"), remark ("2 cards"), recorded ✓. Progress "12/14 recorded".
- **Requests:** client requests for this project.
- **Notes.**

Archive and delete (delete needs typed confirmation).

---

## 6. Calendar [v1]

Month view (default) + week view. Each event chip: project name, event name, crew assigned x/y. Colour: all crew assigned = green, some missing = amber, clash = red. Click → event drawer with crew slots (assign inline, same clash logic). Filter by team member ("show Arjun's schedule"). Export CSV. Opens on the current month; "Today" button; jump to next event if the month is empty.

Crew view: only their own events, as a simple list by date, mobile-first.

---

## 7. Post-production [v1]

All deliverables across active projects. Stat cards: total, not started, in progress, in review, done, **overdue**. Columns: project (+ first event date), deliverable, spec, assigned to (dropdown), status (dropdown), due date (red if overdue), gallery link (paste URL; shown in portal), visible to client (toggle). Filters: status, assignee, project, type. Sort: due date, date added. Bulk: change status / assignee. Setting status to done stamps `completed_at`.

---

## 8. Client requests [v1]

Tabs: Pending / Done. Columns: project, category (photos / video / album / other), description, source badge (portal / studio), assigned to, created, **Mark done**. Add request manually from a project. New portal requests show a count badge in the sidebar.

---

## 9. Team [v1]

**Roster:** name, role title, phone (eye toggle = show to client in portal), type (in-house / freelancer), default crew role, day rate, active. Add / edit / deactivate. "Invite to log in" [v1.1]: sends a link; on login, creates a `studio_members` row with role crew and links `team_members.user_id`.

**Freelancer priority:** a drag-to-reorder list of freelancers per crew role (writes `priority`).

---

## 10. Finances [v1]

Top cards: received, balance due, **overdue**, crew payouts, expenses, net profit. Date range filter (this month, this quarter, this FY (Apr–Mar), custom).

Tabs:
- **By project:** rows from `v_project_finance`; expand to see the payment schedule.
- **Company expenses:** expenses with no project (rent, software, equipment). Add expense.
- **All transactions:** payments received + expenses + payouts in one list, date sorted. Export CSV (for the accountant).

---

## 11. Settings [v1]

Tabs:
- **Studio:** name, logo, WhatsApp, email, address, city, GSTIN, **UPI ID + payee name** (needed for payment QR), enquiry form link + QR download, default quote terms.
- **Services & crew roles:** crew roles with full/half day rates (drag to reorder); add-on services with price.
- **Deliverables:** name, default spec, turnaround days ("days after last event"), price.
- **Packages:** named bundles of crew per event + services + deliverables + price. Used in the quote builder.
- **Payment split:** rows of name, %, anchor (on booking / before first event / after last event), days. Must total 100% (show running total).
- **Team access:** members with roles (owner / manager / crew); invite by email [v1.1].
- **Plan & billing:** current plan [v1.1 with Razorpay Subscriptions].

---

## 12. Client portal `/p/[token]` [v1]

Mobile-first, no login, data from `get_portal()`.
- Header: studio logo + name, "Hi {client}".
- **Schedule:** events with date, time, venue (maps link), crew names (phones only if the studio allowed).
- **Your deliverables:** name, spec, status as a simple progress (Not started → Editing → Review → Ready), expected date, **Open gallery** when a link exists.
- **Payments:** each instalment with amount, due date, status; overdue in red; **Pay ₹X** UPI button/QR for the next unpaid one; "Sent the payment? Share the screenshot on WhatsApp".
- **Requests:** list + "Ask for a change" form (category + description) → `submit_portal_request()`.
- Footer: WhatsApp the studio.

---

## 13. WhatsApp templates (`src/lib/whatsapp.ts`) [v1]

One function per template, all returning a `wa.me` URL. Hinglish-friendly, short, editable later in settings [later].
- `leadIntro(lead, studio)`
- `sendQuote(client, studio, quoteUrl)`
- `paymentReminder(client, payment, upiUrl, portalUrl)`
- `callSheet(member, event, project, studio)`
- `deliverableReady(client, deliverable, portalUrl)`
- `portalLink(client, portalUrl)`

[v1.1] the same templates via WhatsApp Cloud API with approved templates and pg_cron schedules: payment reminder 3 days before due, on the due date and 3 days after; call sheet the evening before an event.

---

## 14. CSV import [v1]

Import for enquiries, projects (one row per event, grouped by project name) and team. Steps: upload → column mapping (auto-guessed; [v1.1] AI-mapped via Bedrock) → preview with errors per row → import. Export CSV on every list.

---

## 15. Landing + pricing [v1, day 13]

One page: headline ("Run your wedding studio from one link, not 40 WhatsApp groups"), 3 key features (book + collect advance in one link, crew calendar with clash warnings, client portal), screenshots, pricing (Free / Founding Pro ₹4,999/yr / Studio ₹9,999/yr), FAQ, "Start free". Founding offer: first 100 studios, price locked.

---

## 16. Not in v1
Photo/video hosting · OTP e-signing · custom domains · native apps · Razorpay webhooks + subscriptions (v1.1) · automated WhatsApp (v1.1) · AI quote drafting, freelancer yes/no links (v1.2) · album photo selection (later).
