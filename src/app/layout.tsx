import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Inter } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { Toaster } from "@/components/ui/sonner";
import { ZodJitless } from "@/components/app/ZodJitless";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: { default: "Studio OS", template: "%s · Studio OS" },
  description: "Run your wedding photography studio, from enquiry to final payment.",
};

// cover: lets fixed bars use env(safe-area-inset-bottom) above the iPhone home indicator
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // The proxy sets a fresh CSP nonce per request (src/proxy.ts). Reading the request headers makes every page render per request,
  // which is what lets Next put that nonce on its own scripts; x-nonce is the same value; it is also exposed
  // as <meta name="csp-nonce"> (the documented way for client code that adds its own scripts to read it).
  const h = await headers();
  const nonce = h.get("x-nonce") ?? undefined;
  // TEMPORARY diagnostic (remove after the nonce question is settled): booleans only, never a header value.
  const diag = `req-csp=${h.has("content-security-policy") ? 1 : 0};req-report-only=${h.has("content-security-policy-report-only") ? 1 : 0};x-nonce=${nonce ? 1 : 0}`;
  return (
    <html
      lang="en"
      className={cn("h-full antialiased font-sans", inter.variable)}
    >
      <head>
        {nonce && <meta name="csp-nonce" content={nonce} />}
        <meta name="x-csp-diag" content={diag} />
      </head>
      <body className="min-h-full flex flex-col">
        <ZodJitless />
        {children}
        <Toaster theme="light" richColors position="top-center" />
      </body>
    </html>
  );
}
