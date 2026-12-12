import { Suspense, type ReactNode } from "react";
import { PageHeader } from "@/components/app/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { requireRole } from "@/features/studio/queries";
import { SettingsSideNav, SettingsTabs } from "@/features/settings/components/SettingsTabs";

/** Owner/manager only. Crew get a 404 (the proxy answers it first). */
async function Guard({ children }: { children: ReactNode }) {
  await requireRole(["owner", "manager"]);
  return children;
}

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PageHeader title="Settings" description="Your studio, prices and defaults for quotes." />
      <SettingsTabs />
      <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8">
        <SettingsSideNav />
        <div className="min-w-0">
          <Suspense fallback={<SettingsSkeleton />}>
            <Guard>{children}</Guard>
          </Suspense>
        </div>
      </div>
    </>
  );
}

function SettingsSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-2/3" />
    </div>
  );
}
