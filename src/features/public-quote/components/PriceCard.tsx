import type { ReactNode } from "react";
import { anchorLabel, paymentPlan } from "@/features/quotes/paymentPlan";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { PublicQuote } from "../schemas";

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{children}</span>
    </div>
  );
}

/**
 * The total in big type. A package price is shown as "Package price ₹X (incl. GST)"
 * with no breakdown; otherwise subtotal / discount / GST when they apply.
 * Then the payment plan, from the same function as the studio's preview.
 */
export function PriceCard({ data }: { data: PublicQuote }) {
  const { quote } = data;
  const b = quote.breakdown;
  const plan = paymentPlan(
    quote.total,
    data.payment_plan,
    data.events.map((e) => e.date),
    data.today,
  );
  const showBreakdown = !quote.package_price && b && (b.discount > 0 || b.tax_amount > 0);

  return (
    <section aria-labelledby="price-heading" className="overflow-hidden rounded-card border bg-card shadow-card">
      <div className="flex flex-col items-center gap-1 border-b bg-gold-tint px-6 py-7 text-center">
        <h2 id="price-heading" className="text-sm font-medium tracking-wide text-muted-foreground">
          {quote.package_price ? "Package price" : "Total"}
        </h2>
        <p className="font-serif text-4xl font-semibold tabular-nums sm:text-5xl">{formatMoney(quote.total)}</p>
        {quote.package_price ? (
          <p className="text-xs text-muted-foreground">(incl. GST)</p>
        ) : (
          b && b.tax_amount > 0 && <p className="text-xs text-muted-foreground">incl. {b.tax_percent}% GST</p>
        )}
      </div>

      {showBreakdown && b && (
        <div className="flex flex-col gap-2 border-b px-5 py-4">
          <Row label="Subtotal">{formatMoney(b.subtotal)}</Row>
          {b.discount > 0 && <Row label="Discount">−{formatMoney(b.discount)}</Row>}
          {b.tax_amount > 0 && <Row label={`GST (${b.tax_percent}%)`}>{formatMoney(b.tax_amount)}</Row>}
        </div>
      )}

      {plan.length > 0 && (
        <div className="flex flex-col gap-3 px-5 py-4">
          <h3 className="text-sm font-semibold">Payment plan</h3>
          <ol className="flex flex-col gap-3">
            {plan.map((p, i) => (
              <li key={i} className="flex items-start justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">
                    {p.name} <span className="font-normal text-muted-foreground">· {p.percent}%</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {anchorLabel(p.anchor, p.offsetDays)}
                    {p.anchor !== "on_booking" && p.dueDate && ` · ${formatDate(p.dueDate)}`}
                  </p>
                </div>
                <span className="shrink-0 font-medium tabular-nums">{formatMoney(p.amount)}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
