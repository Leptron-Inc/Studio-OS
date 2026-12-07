import type { Metadata } from "next";
import { fraunces } from "@/lib/fonts";

/**
 * Client portal links are private: never indexed, and the token in the URL is never sent to other
 * sites as a referrer (wa.me, UPI apps, map links, logo hosts). next.config.ts sets the matching
 * HTTP headers for /p/*.
 */
export const metadata: Metadata = {
  title: "Your wedding page",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default function PortalLayout({ children }: LayoutProps<"/p">) {
  return <div className={`${fraunces.variable} flex min-h-svh flex-col bg-background`}>{children}</div>;
}
