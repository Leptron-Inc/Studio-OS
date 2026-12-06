import { Avatar } from "@/components/app/Avatar";

/** Studio profile: cover band, logo, name and three real counts. The cover is a token gradient (no upload exists yet). */
export function StudioProfileHeader({
  name, city, slug, logoUrl, stats,
}: {
  name: string;
  city: string | null;
  slug: string;
  logoUrl: string | null;
  stats: { projects: number; clients: number; team: number };
}) {
  const items = [
    { label: "Projects", value: stats.projects },
    { label: "Clients", value: stats.clients },
    { label: "Team members", value: stats.team },
  ];
  return (
    <section className="overflow-hidden rounded-card bg-card" aria-label="Studio profile">
      <div className="h-24 bg-gradient-to-r from-chart-heat-0 via-chart-heat-1 to-chart-heat-2" aria-hidden />
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4 px-4 pb-4">
        <div className="-mt-8 flex items-end gap-3">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="size-16 shrink-0 rounded-subcard border-2 border-white bg-white object-cover" />
          ) : (
            <Avatar name={name} className="size-16 rounded-subcard border-2 border-white text-xl" />
          )}
          <div className="min-w-0 pb-0.5">
            <h2 className="truncate text-xl font-medium">{name}</h2>
            <p className="truncate text-sm text-muted-foreground">{[city, `/e/${slug}`].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <dl className="ml-auto flex gap-2">
          {items.map((i) => (
            <div key={i.label} className="subcard min-w-24 px-3 py-2">
              <dt className="text-sm text-muted-foreground">{i.label}</dt>
              <dd className="text-xl font-medium tabular-nums">{i.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
