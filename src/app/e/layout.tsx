import { fraunces } from "@/lib/fonts";

/** The public enquiry form: client-facing, so it gets the serif headings too. */
export default function EnquiryLayout({ children }: LayoutProps<"/e">) {
  return <div className={`${fraunces.variable} contents`}>{children}</div>;
}
