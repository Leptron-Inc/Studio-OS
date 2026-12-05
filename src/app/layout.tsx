import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { Toaster } from "@/components/ui/sonner";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
// Serif for headings on client-facing pages only (/q, /p)
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces" });

export const metadata: Metadata = {
  title: { default: "Studio OS", template: "%s · Studio OS" },
  description: "Run your wedding photography studio, from enquiry to final payment.",
};

// cover: lets fixed bars use env(safe-area-inset-bottom) above the iPhone home indicator
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={cn("h-full antialiased font-sans", inter.variable, fraunces.variable)}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster theme="light" richColors position="top-center" />
      </body>
    </html>
  );
}
