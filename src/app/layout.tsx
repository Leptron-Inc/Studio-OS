import type { Metadata, Viewport } from "next";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={cn("h-full antialiased font-sans", inter.variable)}
    >
      <body className="min-h-full flex flex-col">
        <ZodJitless />
        {children}
        <Toaster theme="light" richColors position="top-center" />
      </body>
    </html>
  );
}
