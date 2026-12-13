"use client";

import { Pencil, Phone } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { StatusBadge } from "@/components/app/StatusBadge";
import { Button, buttonVariants } from "@/components/ui/button";
import { quoteDisplayStatus } from "@/features/quotes/constants";
import { formatDate, formatDateTime, todayIST } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { formatPhone, formatPhoneForInput } from "@/lib/phone";
import { leadIntro } from "@/lib/whatsapp";
import { LEAD_SOURCES, sourceLabel, type LeadSource } from "../constants";
import type { LeadDetailData } from "../queries";
import type { LeadFormInput } from "../schemas";
import { CreateQuoteButton } from "./CreateQuoteButton";
import { FollowUpText } from "./FollowUpText";
import { LeadActivity } from "./LeadActivity";
import { LeadFormSheet } from "./LeadFormSheet";
import { LeadStatusMenu } from "./LeadStatusMenu";
import { WhatsAppIntroButton } from "./WhatsAppIntroButton";

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2" : undefined}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm break-words">{children}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

const asSource = (s: string): LeadSource => ((LEAD_SOURCES as readonly string[]).includes(s) ? (s as LeadSource) : "other");

/** Used in the list's drawer and on /app/enquiries/[id]. */
export function LeadDetail({ data }: { data: LeadDetailData }) {
  const { lead, events, quotes, samePhone, studioName, projects } = data;
  const [editing, setEditing] = useState(false);
  const closed = lead.status === "won" || lead.status === "lost";
  const today = todayIST();

  const formDefaults: LeadFormInput = {
    name: lead.name,
    partner_name: lead.partner_name ?? "",
    phone: formatPhoneForInput(lead.phone),
    email: lead.email ?? "",
    wedding_date: lead.wedding_date ?? "",
    city: lead.city ?? "",
    budget: lead.budget === null ? null : Number(lead.budget),
    source: asSource(lead.source),
    events_note: lead.events_note ?? "",
    notes: lead.notes ?? "",
    follow_up_on: lead.follow_up_on ?? "",
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold tracking-tight">
            {lead.name}
            {lead.partner_name && <span className="font-normal text-muted-foreground"> &amp; {lead.partner_name}</span>}
          </h2>
          <StatusBadge status={lead.status} />
        </div>
        <p className="text-xs text-muted-foreground">
          Received {formatDateTime(lead.created_at)} · {sourceLabel(lead.source)}
        </p>
        <div className="flex flex-wrap gap-2">
          <WhatsAppIntroButton
            leadId={lead.id}
            status={lead.status}
            href={leadIntro({ name: lead.name, phone: lead.phone, wedding_date: lead.wedding_date }, { name: studioName })}
          />
          {lead.phone && (
            <a href={`tel:${lead.phone}`} className={buttonVariants({ variant: "outline" })}>
              <Phone /> Call
            </a>
          )}
          {!closed && <CreateQuoteButton leadId={lead.id} variant={quotes.length > 0 ? "outline" : "default"} />}
          <Button variant="outline" onClick={() => setEditing(true)}>
            <Pencil /> Edit
          </Button>
          <LeadStatusMenu leadId={lead.id} leadName={lead.name} status={lead.status} />
        </div>
      </div>

      {lead.status === "lost" && lead.lost_reason && (
        <p className="rounded-lg bg-status-red px-3 py-2 text-sm text-status-red-fg">Lost: {lead.lost_reason}</p>
      )}

      {samePhone.length > 0 && (
        <div className="rounded-lg bg-status-amber px-3 py-2 text-sm text-status-amber-fg">
          Also enquired from this number:{" "}
          {samePhone.map((s, i) => (
            <span key={s.id}>
              {i > 0 && ", "}
              <Link href={`/app/enquiries/${s.id}`} className="font-medium underline">
                {s.name}
              </Link>{" "}
              ({formatDate(s.created_at)})
            </span>
          ))}
        </div>
      )}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <Field label="Phone">{formatPhone(lead.phone)}</Field>
        <Field label="Email">{lead.email ?? "—"}</Field>
        <Field label="Wedding date">{formatDate(lead.wedding_date)}</Field>
        <Field label="City">{lead.city ?? "—"}</Field>
        <Field label="Budget">{lead.budget === null ? "—" : formatMoney(lead.budget)}</Field>
        <Field label="Next follow-up">
          <FollowUpText date={lead.follow_up_on} closed={closed} />
        </Field>
        {lead.events_note && (
          <Field label="Events" wide>
            {lead.events_note}
          </Field>
        )}
        {lead.notes && (
          <Field label="Notes" wide>
            <span className="whitespace-pre-line">{lead.notes}</span>
          </Field>
        )}
        {lead.raw_message && (
          <Field label={lead.source === "enquiry_form" ? "Their message" : "Original message"} wide>
            <span className="block rounded-lg bg-muted/50 px-3 py-2 whitespace-pre-line">{lead.raw_message}</span>
          </Field>
        )}
      </dl>

      <Section title="Quotes">
        {quotes.length === 0 ? (
          <p className="text-sm text-muted-foreground">No quotes yet.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {quotes.map((q) => (
              <li key={q.id}>
                <Link
                  href={`/app/quotes/${q.id}`}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-sm hover:bg-muted/50"
                >
                  <span className="min-w-0">
                    <span className="block font-medium break-words">{q.title}</span>
                    <span className="block text-xs text-muted-foreground">Created {formatDate(q.created_at)}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="tabular-nums">{formatMoney(q.total)}</span>
                    <StatusBadge status={quoteDisplayStatus(q, today)} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {projects.length > 0 && (
        <Section title="Project">
          <ul className="divide-y rounded-lg border">
            {projects.map((p) => (
              <li key={p.id}>
                <Link href={`/app/projects/${p.id}`} className="flex items-center justify-between gap-3 px-3 py-2 text-sm hover:bg-muted/50">
                  <span className="font-medium break-words">{p.name}</span>
                  <StatusBadge status={p.status} />
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Activity">
        <LeadActivity events={events} />
      </Section>

      <LeadFormSheet open={editing} onOpenChange={setEditing} leadId={lead.id} defaults={formDefaults} />
    </div>
  );
}
