"use client";

import { Download, Loader2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { todayIST } from "@/lib/dates";
import { exportLeadsCsv } from "../actions";
import { parseLeadFilters } from "../schemas";

/** Exports what the current filters show. */
export function ExportCsvButton() {
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  function run() {
    startTransition(async () => {
      const filters = parseLeadFilters(Object.fromEntries(params.entries()));
      const res = await exportLeadsCsv(filters);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      const url = URL.createObjectURL(new Blob([res.data.csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `enquiries-${todayIST()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(
        res.data.truncated
          ? `Exported the first ${res.data.count} enquiries. Narrow the filters for the rest.`
          : `Exported ${res.data.count} ${res.data.count === 1 ? "enquiry" : "enquiries"}`,
      );
    });
  }

  return (
    <Button variant="outline" onClick={run} disabled={pending}>
      {pending ? <Loader2 className="animate-spin" /> : <Download />}
      <span className="hidden sm:inline">Export CSV</span>
      <span className="sm:hidden">Export</span>
    </Button>
  );
}
