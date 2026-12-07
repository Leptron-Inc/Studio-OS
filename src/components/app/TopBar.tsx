import type { CurrentStudio } from "@/features/studio/queries";
import { Breadcrumb } from "./Breadcrumb";
import { MobileNav } from "./MobileNav";
import { AccountCard, StudioRow } from "./Sidebar";

export function TopBar({ current, hrefs, counts }: { current: CurrentStudio; hrefs: string[]; counts?: Record<string, number> }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 bg-background/90 px-4 backdrop-blur sm:px-6">
      <MobileNav hrefs={hrefs} counts={counts} header={<StudioRow current={current} />} footer={<AccountCard current={current} />} />
      <Breadcrumb studioName={current.studio.name} />
    </header>
  );
}
