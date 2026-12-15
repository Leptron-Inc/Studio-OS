import { Check } from "lucide-react";
import type { PublicQuote } from "../schemas";

/** Deliverables (with spec) and add-on services. No prices. */
export function IncludedList({ deliverables, services }: Pick<PublicQuote, "deliverables" | "services">) {
  if (deliverables.length === 0 && services.length === 0) return null;

  return (
    <section className="flex flex-col gap-3 rounded-card border bg-card p-5 shadow-card" aria-labelledby="included-heading">
      <h2 id="included-heading" className="font-serif text-xl font-semibold">
        What you&apos;ll receive
      </h2>
      <ul className="flex flex-col divide-y">
        {deliverables.map((d, i) => (
          <li key={`d${i}`} className="flex items-start gap-3 py-3">
            <Check className="mt-0.5 size-4 shrink-0 text-gold-deep" />
            <div className="min-w-0">
              <p className="font-medium">{d.name}</p>
              {d.spec && <p className="text-sm text-muted-foreground">{d.spec}</p>}
            </div>
          </li>
        ))}
        {services.map((s, i) => (
          <li key={`s${i}`} className="flex items-start gap-3 py-3">
            <Check className="mt-0.5 size-4 shrink-0 text-gold-deep" />
            <p className="font-medium">
              {s.name}
              {s.qty > 1 && <span className="font-normal text-muted-foreground"> × {s.qty}</span>}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
