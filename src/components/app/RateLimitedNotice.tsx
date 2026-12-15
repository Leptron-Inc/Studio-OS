import { Clock } from "lucide-react";
import { NoticePage } from "@/components/app/NoticePage";

/** Shown by public pages (/e, /q, /p) when a visitor is over a rate limit. Never looks like "not found". */
export function RateLimitedNotice() {
  return (
    <NoticePage serif icon={Clock} title="Please try again in a few minutes" description="This page has been opened a lot in a short time." />
  );
}
