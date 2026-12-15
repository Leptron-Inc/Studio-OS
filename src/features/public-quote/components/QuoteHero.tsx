import { formatDate } from "@/lib/dates";
import { coupleName } from "../format";
import type { PublicQuote } from "../schemas";
import { isQuoteExpired, titleHasCouple } from "../state";

/** Studio logo (or initial) and name, then who it's for and the title. */
export function QuoteHero({ data, showValidity = true }: { data: PublicQuote; showValidity?: boolean }) {
  const { studio, quote } = data;
  const couple = coupleName(data.client);
  const showCouple = couple && !titleHasCouple(quote.title, couple);

  return (
    <header className="flex flex-col items-center gap-5 pt-2 text-center">
      <div className="flex items-center gap-3">
        {studio.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- Supabase public URL, any size/shape
          <img src={studio.logo_url} alt={`${studio.name} logo`} className="max-h-12 max-w-32 object-contain" />
        ) : (
          <span aria-hidden className="flex size-11 items-center justify-center rounded-subcard bg-primary font-serif text-lg font-semibold text-primary-foreground">
            {studio.name.trim().charAt(0).toUpperCase()}
          </span>
        )}
        <p className="text-left text-sm font-medium text-muted-foreground">
          {studio.name}
          {studio.city && <span className="block font-normal">{studio.city}</span>}
        </p>
      </div>

      <div className="flex flex-col items-center gap-2">
        {showCouple && <p className="text-sm text-muted-foreground">Prepared for {couple}</p>}
        <h1 className="max-w-xl font-serif text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">{quote.title}</h1>
        {showValidity && quote.valid_until && !isQuoteExpired(quote) && (
          <p className="text-sm text-muted-foreground">Valid until {formatDate(quote.valid_until)}</p>
        )}
      </div>
      <div className="h-px w-16 bg-brand-accent" aria-hidden />
    </header>
  );
}
