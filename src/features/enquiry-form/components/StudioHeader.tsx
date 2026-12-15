import type { PublicStudio } from "../schemas";

/** Logo + name at the top of client-facing pages. Serif heading (client-facing only). */
export function StudioHeader({ studio }: { studio: PublicStudio }) {
  return (
    <header className="flex flex-col items-center gap-3 text-center">
      {studio.logo_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- Supabase public URL, any size/shape
        <img
          src={studio.logo_url}
          alt={`${studio.name} logo`}
          className="max-h-20 max-w-48 object-contain"
        />
      ) : (
        <span aria-hidden className="flex size-12 items-center justify-center rounded-subcard bg-primary font-serif text-xl font-semibold text-primary-foreground">
          {studio.name.trim().charAt(0).toUpperCase()}
        </span>
      )}
      <div>
        <h1 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">{studio.name}</h1>
        {studio.city && <p className="mt-1 text-sm text-muted-foreground">Wedding photography &amp; films · {studio.city}</p>}
      </div>
    </header>
  );
}
