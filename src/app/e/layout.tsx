import type { Metadata } from "next";
import { fraunces } from "@/lib/fonts";

// Public by design (couples open it from a studio's link), but not something to list in search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The public enquiry form: client-facing, so it gets the serif headings too. */
export default function EnquiryLayout({ children }: LayoutProps<"/e">) {
  return <div className={`${fraunces.variable} contents`}>{children}</div>;
}
