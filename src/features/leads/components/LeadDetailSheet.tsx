"use client";

import { Maximize2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import type { LeadDetailData } from "../queries";
import { LeadDetail } from "./LeadDetail";

/** The list's drawer. Open while ?lead=<id> is in the URL; closing removes it. */
export function LeadDetailSheet({ data }: { data: LeadDetailData }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function close() {
    const next = new URLSearchParams(params.toString());
    next.delete("lead");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  return (
    <Sheet open onOpenChange={(open) => !open && close()}>
      <SheetContent side="right" className="data-[side=right]:w-full gap-0 overflow-y-auto p-0 data-[side=right]:sm:max-w-xl">
        <div className="flex items-center justify-between border-b px-4 py-3 pr-12">
          <SheetTitle className="text-sm font-medium text-muted-foreground">Enquiry</SheetTitle>
          <Link
            href={`/app/enquiries/${data.lead.id}`}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
            aria-label="Open full page"
          >
            <Maximize2 /> <span className="hidden sm:inline">Full page</span>
          </Link>
        </div>
        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
          <LeadDetail data={data} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
