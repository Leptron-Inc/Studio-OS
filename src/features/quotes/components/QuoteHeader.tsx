import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/app/StatusBadge";
import type { QuoteDisplayStatus } from "../constants";
import type { QuoteBuilderData } from "../queries";

/** Back to the enquiry, quote title, and both status chips. */
export function QuoteHeader({
  title,
  status,
  lead,
}: {
  title: string;
  status: QuoteDisplayStatus;
  lead: QuoteBuilderData["lead"];
}) {
  return (
    <div className="flex flex-col gap-3">
      <Link
        href={lead ? `/app/enquiries/${lead.id}` : "/app/enquiries"}
        className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> {lead ? lead.name : "Enquiries"}
      </Link>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="min-w-0 text-2xl font-semibold tracking-tight break-words">{title}</h1>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          Quote <StatusBadge status={status} />
        </span>
        {lead && (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            Enquiry <StatusBadge status={lead.status} />
          </span>
        )}
      </div>
    </div>
  );
}
