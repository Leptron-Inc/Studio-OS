import type { Portal } from "../schemas";

/** Studio logo and name, then "Hi {client}". Logo failures fall back to the studio's initial. */
export function PortalHeader({ studio, clientName, projectName }: { studio: Portal["studio"]; clientName: string | null; projectName: string }) {
  const first = clientName?.trim().split(/\s+/)[0];
  return (
    <header className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        {studio.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- studio-uploaded logo, small
          <img src={studio.logo_url} alt="" className="size-11 rounded-subcard border bg-white object-cover" referrerPolicy="no-referrer" />
        ) : (
          <span aria-hidden className="flex size-11 items-center justify-center rounded-subcard bg-primary font-serif text-lg font-semibold text-primary-foreground">
            {studio.name.trim().charAt(0).toUpperCase()}
          </span>
        )}
        <p className="min-w-0 text-sm font-medium text-muted-foreground">{studio.name}</p>
      </div>
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">{first ? `Hi ${first}` : "Hello"}</h1>
        <p className="mt-1 text-muted-foreground">{projectName}</p>
        <div className="mt-3 h-px w-12 bg-brand-accent" aria-hidden />
      </div>
    </header>
  );
}
