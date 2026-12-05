import { formatDate } from "@/lib/dates";
import { coupleName } from "../format";
import type { PublicQuote } from "../schemas";

/** Studio logo + name, then who it's for and the title. */
export function QuoteHero({ data, showValidity = true }: { data: PublicQuote; showValidity?: boolean }) {
  const { studio, quote } = data;
  const couple = coupleName(data.client);

  return (
    <header className="flex flex-col items-center gap-6 pt-4 text-center">
      <div className="flex flex-col items-center gap-3">
        {studio.logo_url && (
          // eslint-disable-next-line @next/next/no-img-element -- Supabase public URL, any size/shape
          <img src={studio.logo_url} alt={`${studio.name} logo`} className="max-h-16 max-w-40 object-contain" />
        )}
        <p className="text-sm font-medium tracking-wide text-muted-foreground">
          {studio.name}
          {studio.city && <span className="font-normal"> · {studio.city}</span>}
        </p>
      </div>

      <div className="flex flex-col items-center gap-2">
        {couple && <p className="text-sm text-muted-foreground">Prepared for {couple}</p>}
        <h1 className="max-w-md font-serif text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
          {quote.title}
        </h1>
        {showValidity && quote.valid_until && !quote.expired && (
          <p className="text-xs text-muted-foreground">Valid until {formatDate(quote.valid_until)}</p>
        )}
      </div>
      <div className="h-px w-16 bg-brand-accent" aria-hidden />
    </header>
  );
}
