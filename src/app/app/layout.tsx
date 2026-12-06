import { Suspense, type ReactNode } from "react";
import { Sidebar } from "@/components/app/Sidebar";
import { TopBar } from "@/components/app/TopBar";
import { navForRole } from "@/components/app/nav";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentStudio } from "@/features/studio/queries";

async function AppShell({ children }: { children: ReactNode }) {
  const current = await getCurrentStudio();
  const hrefs = navForRole(current.role).map((i) => i.href);

  return (
    <div className="flex min-h-svh">
      <Sidebar hrefs={hrefs} current={current} />
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[284px]">
        <TopBar current={current} hrefs={hrefs} />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-2 pb-4 sm:px-6 sm:pb-6">{children}</main>
      </div>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-svh">
      <div className="fixed top-3 bottom-3 left-3 hidden w-[260px] rounded-sidebar border border-white bg-sidebar shadow-sidebar lg:block" />
      <div className="flex-1 lg:pl-[284px]">
        <div className="h-14" />
        <div className="space-y-4 p-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    </div>
  );
}

// The shell skeleton streams while the session and studio load.
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
