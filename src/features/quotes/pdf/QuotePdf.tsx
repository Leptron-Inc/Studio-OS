import "server-only";
import path from "node:path";
import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { crewLabel, eventDate, timeRange } from "@/features/public-quote/format";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { anchorLabel } from "../paymentPlan";
import type { QuotePdfData } from "./data";

// Brand colours from CLAUDE.md (CSS variables don't exist inside a PDF).
const PRIMARY = "#0F5D4A";
const ACCENT = "#E8A33D";
const MUTED = "#6B7280";
const BORDER = "#E5E7EB";

// Inter has the ₹ glyph; the PDF's built-in Helvetica doesn't. Files are traced via next.config.ts.
const fontDir = path.join(process.cwd(), "src/features/quotes/pdf/fonts");
Font.register({
  family: "Inter",
  fonts: [
    { src: path.join(fontDir, "Inter-Regular.ttf"), fontWeight: 400 },
    { src: path.join(fontDir, "Inter-SemiBold.ttf"), fontWeight: 600 },
  ],
});
Font.registerHyphenationCallback((word) => [word]);

const s = StyleSheet.create({
  page: { fontFamily: "Inter", fontSize: 10, color: "#111827", paddingTop: 40, paddingBottom: 56, paddingHorizontal: 44, lineHeight: 1.45 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 22 },
  logo: { width: 120, height: 48, objectFit: "contain", objectPositionX: 0, marginBottom: 6 },
  studioName: { fontSize: 14, fontWeight: 600 },
  small: { fontSize: 8.5, color: MUTED },
  right: { alignItems: "flex-end", maxWidth: 220 },
  rule: { height: 2, width: 40, backgroundColor: ACCENT, marginVertical: 14 },
  eyebrow: { fontSize: 9, color: MUTED },
  title: { fontSize: 20, fontWeight: 600, color: PRIMARY, marginTop: 2 },
  h2: { fontSize: 12, fontWeight: 600, marginTop: 20, marginBottom: 8 },
  event: { flexDirection: "row", paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: BORDER },
  eventDate: { width: 120, fontSize: 9, color: PRIMARY, fontWeight: 600 },
  eventBody: { flex: 1 },
  bold: { fontWeight: 600 },
  item: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: BORDER },
  totalBox: { marginTop: 20, padding: 14, backgroundColor: PRIMARY, color: "#FFFFFF", borderRadius: 6, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  totalAmount: { fontSize: 20, fontWeight: 600 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  terms: { fontSize: 8.5, color: MUTED },
  footerLeft: { position: "absolute", bottom: 24, left: 44, fontSize: 8, color: MUTED },
});

function QuotePdf({ d }: { d: QuotePdfData }) {
  const contact = [d.studio.whatsapp && formatPhone(d.studio.whatsapp), d.studio.email].filter(Boolean).join(" · ");
  return (
    <Document title={d.title} author={d.studio.name} subject="Wedding quote" creator={d.studio.name} producer={d.studio.name}>
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <View>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
            {d.studio.logo && <Image src={d.studio.logo} style={s.logo} />}
            <Text style={s.studioName}>{d.studio.name}</Text>
            {d.studio.city && <Text style={s.small}>{d.studio.city}</Text>}
          </View>
          <View style={s.right}>
            {contact && <Text style={s.small}>{contact}</Text>}
            {d.studio.address && <Text style={[s.small, { textAlign: "right" }]}>{d.studio.address}</Text>}
            {d.studio.gstin && <Text style={s.small}>GSTIN {d.studio.gstin}</Text>}
          </View>
        </View>

        <Text style={s.eyebrow}>
          {d.couple ? `Prepared for ${d.couple} · ` : ""}
          {formatDate(d.createdAt)}
          {d.validUntil ? ` · Valid until ${formatDate(d.validUntil)}` : ""}
        </Text>
        <Text style={s.title}>{d.title}</Text>
        <View style={s.rule} />

        {d.events.length > 0 && (
          <View>
            <Text style={s.h2}>Events</Text>
            {d.events.map((e, i) => (
              <View key={i} style={s.event} wrap={false}>
                <Text style={s.eventDate}>{eventDate(e.date) ?? "Date to be confirmed"}</Text>
                <View style={s.eventBody}>
                  <Text style={s.bold}>{e.name}</Text>
                  {(timeRange(e.start, e.end) || e.place) && (
                    <Text style={s.small}>{[timeRange(e.start, e.end), e.place].filter(Boolean).join(" · ")}</Text>
                  )}
                  {e.crew.length > 0 && <Text>{e.crew.map((c) => crewLabel(c.role, c.qty)).join(", ")}</Text>}
                </View>
              </View>
            ))}
          </View>
        )}

        {(d.deliverables.length > 0 || d.services.length > 0) && (
          <View>
            <Text style={s.h2}>What you&apos;ll receive</Text>
            {d.deliverables.map((x, i) => (
              <View key={`d${i}`} style={s.item} wrap={false}>
                <Text style={s.bold}>{x.name}</Text>
                <Text style={s.small}>{x.spec ?? ""}</Text>
              </View>
            ))}
            {d.services.map((x, i) => (
              <View key={`s${i}`} style={s.item} wrap={false}>
                <Text style={s.bold}>{x.name}</Text>
                <Text style={s.small}>{x.qty > 1 ? `× ${x.qty}` : ""}</Text>
              </View>
            ))}
          </View>
        )}

        <View wrap={false}>
          {d.breakdown && (d.breakdown.discount > 0 || d.breakdown.taxAmount > 0) && (
            <View style={{ marginTop: 16 }}>
              <View style={s.row}>
                <Text>Subtotal</Text>
                <Text>{formatMoney(d.breakdown.subtotal)}</Text>
              </View>
              {d.breakdown.discount > 0 && (
                <View style={s.row}>
                  <Text>Discount</Text>
                  <Text>−{formatMoney(d.breakdown.discount)}</Text>
                </View>
              )}
              {d.breakdown.taxAmount > 0 && (
                <View style={s.row}>
                  <Text>GST ({d.breakdown.taxPercent}%)</Text>
                  <Text>{formatMoney(d.breakdown.taxAmount)}</Text>
                </View>
              )}
            </View>
          )}
          <View style={s.totalBox}>
            <Text style={s.bold}>{d.packagePrice ? "Package price (incl. GST)" : "Total"}</Text>
            <Text style={s.totalAmount}>{formatMoney(d.total)}</Text>
          </View>
        </View>

        {d.plan.length > 0 && (
          <View wrap={false}>
            <Text style={s.h2}>Payment plan</Text>
            {d.plan.map((p, i) => (
              <View key={i} style={s.item}>
                <View>
                  <Text style={s.bold}>
                    {p.name} · {p.percent}%
                  </Text>
                  <Text style={s.small}>
                    {anchorLabel(p.anchor, p.offsetDays)}
                    {p.anchor !== "on_booking" && p.dueDate ? ` · ${formatDate(p.dueDate)}` : ""}
                  </Text>
                </View>
                <Text style={s.bold}>{formatMoney(p.amount)}</Text>
              </View>
            ))}
          </View>
        )}

        {d.notes && (
          <View wrap={false}>
            <Text style={s.h2}>Notes</Text>
            <Text>{d.notes}</Text>
          </View>
        )}
        {d.terms && (
          <View>
            <Text style={s.h2}>Terms &amp; conditions</Text>
            <Text style={s.terms}>{d.terms}</Text>
          </View>
        )}

        <Text style={s.footerLeft} fixed>
          {d.studio.name}
        </Text>
      </Page>
    </Document>
  );
}

export function renderQuotePdf(d: QuotePdfData): Promise<Buffer> {
  return renderToBuffer(<QuotePdf d={d} />);
}
