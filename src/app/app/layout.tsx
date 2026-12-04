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
      <Sidebar hrefs={hrefs} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar current={current} hrefs={hrefs} />
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-svh">
      <div className="hidden w-60 shrink-0 border-r bg-sidebar lg:block" />
      <div className="flex-1">
        <div className="h-14 border-b" />
        <div className="space-y-4 p-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    </div>
  );
}

// Cache Components: request-time data (cookies) must sit under <Suspense>.
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
