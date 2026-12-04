import type { CurrentStudio } from "@/features/studio/queries";
import { MobileNav } from "./MobileNav";
import { UserMenu } from "./UserMenu";

export function TopBar({ current, hrefs }: { current: CurrentStudio; hrefs: string[] }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur">
      <MobileNav hrefs={hrefs} />
      <span className="min-w-0 flex-1 truncate font-medium">{current.studio.name}</span>
      <UserMenu
        name={current.user.name}
        email={current.user.email}
        avatarUrl={current.user.avatarUrl}
        role={current.role}
      />
    </header>
  );
}
