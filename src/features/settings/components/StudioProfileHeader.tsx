import { Avatar } from "@/components/app/Avatar";

/** Studio profile: logo, name and three real counts. */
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
    <section className="overflow-hidden table-card" aria-label="Studio profile">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4 p-4">
        <div className="flex min-w-0 items-center gap-3">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="size-16 shrink-0 rounded-subcard bg-white object-cover" />
          ) : (
            <Avatar name={name} className="size-16 rounded-subcard text-xl" />
          )}
          <div className="min-w-0 pb-0.5">
            <h2 className="break-words text-xl font-medium">{name}</h2>
            <p className="break-all text-sm text-muted-foreground">{[city, `/e/${slug}`].filter(Boolean).join(" · ")}</p>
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
