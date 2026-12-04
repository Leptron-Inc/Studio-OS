import { NavLinks } from "./NavLinks";

export function Sidebar({ hrefs }: { hrefs: string[] }) {
  return (
    <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r bg-sidebar p-4 lg:flex">
      <div className="mb-6 flex items-center gap-2 px-2">
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">
          S
        </div>
        <span className="font-semibold tracking-tight">Studio OS</span>
      </div>
      <NavLinks hrefs={hrefs} />
    </aside>
  );
}
