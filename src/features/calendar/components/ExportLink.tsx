import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CalendarParams } from "../schemas";

/** Download the visible month/week as CSV. A plain link (not next/link) so nothing prefetches the file. */
export function ExportLink({ params }: { params: CalendarParams }) {
  const q = new URLSearchParams({ view: params.view, date: params.date });
  if (params.member) q.set("member", params.member);
  if (params.archived) q.set("archived", "1");
  return (
    <a href={`/app/calendar/export?${q.toString()}`} download className={cn(buttonVariants({ variant: "outline" }), "pointer-coarse:min-h-10")}>
      <Download />
      Export CSV
    </a>
  );
}
