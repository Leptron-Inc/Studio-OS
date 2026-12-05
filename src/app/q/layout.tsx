import type { Metadata } from "next";

/**
 * Quote links are private: never indexed, and the token in the URL is never sent
 * to other sites as a referrer (wa.me, UPI apps, logo hosts). next.config.ts also
 * sets the matching HTTP headers for /q/*.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default function PublicQuoteLayout({ children }: LayoutProps<"/q">) {
  return <div className="flex min-h-svh flex-col bg-background">{children}</div>;
}
