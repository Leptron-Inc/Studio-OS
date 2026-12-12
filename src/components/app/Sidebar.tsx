import type { CurrentStudio } from "@/features/studio/queries";
import { BrandMark } from "./BrandMark";
import { NavLinks } from "./NavLinks";
import { UserMenu } from "./UserMenu";

/** Our mark and name, then the studio (name from the database, role) as a pill card with its badge. Top of the sidebar panel. */
export function StudioRow({ current }: { current: CurrentStudio }) {
  const name = current.studio.name;
  const logoUrl = current.studio.logo_url;
  return (
    <div className="flex flex-col gap-3 px-1.5 pt-1.5 pb-1">
      <div className="flex items-center gap-2 px-1">
        <BrandMark className="size-7" />
        <span className="text-base font-bold tracking-tight">Studio OS</span>
      </div>
      <div className="flex items-center gap-2.5 rounded-full border bg-white p-1.5 pr-3 shadow-button">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Supabase public URL
          <img src={logoUrl} alt="" className="size-8 shrink-0 rounded-full border bg-white object-contain" />
        ) : (
          <div aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full border bg-gold-tint text-sm font-bold">
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm leading-tight font-semibold">{name}</p>
          <p className="text-xs leading-tight text-muted-foreground capitalize">{current.role}</p>
        </div>
      </div>
    </div>
  );
}

export function AccountCard({ current }: { current: CurrentStudio }) {
  return (
    <UserMenu
      name={current.user.name}
      email={current.user.email}
      avatarUrl={current.user.avatarUrl}
      role={current.role}
      studioName={current.studio.name}
    />
  );
}

/** The panel body shared by the desktop sidebar and the phone drawer. */
export function SidebarPanel({ hrefs, current, onNavigate, counts }: { hrefs: string[]; current: CurrentStudio; onNavigate?: () => void; counts?: Record<string, number> }) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-2">
      <StudioRow current={current} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <NavLinks hrefs={hrefs} group="main" onNavigate={onNavigate} counts={counts} />
      </div>
      <NavLinks hrefs={hrefs} group="bottom" onNavigate={onNavigate} />
      <AccountCard current={current} />
    </div>
  );
}

export function Sidebar({ hrefs, current, counts }: { hrefs: string[]; current: CurrentStudio; counts?: Record<string, number> }) {
  return (
    <aside
      aria-label="Main"
      className="fixed top-3 bottom-3 left-3 z-40 hidden w-[260px] rounded-sidebar border border-white bg-sidebar p-[5px] shadow-sidebar lg:block"
    >
      <SidebarPanel hrefs={hrefs} current={current} counts={counts} />
    </aside>
  );
}
