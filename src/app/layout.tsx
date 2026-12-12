import type { Metadata, Viewport } from "next";
import { Doto, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { Toaster } from "@/components/ui/sonner";
import { ZodJitless } from "@/components/app/ZodJitless";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans" });
// Dot-matrix digits for at most 3 or 4 headline numbers (DotNumber). Weights 700 and 900 only; digits and commas, never the rupee sign.
const doto = Doto({ subsets: ["latin"], weight: ["700", "900"], variable: "--font-doto" });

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
      className={cn("h-full antialiased font-sans", jakarta.variable, doto.variable)}
    >
      <body className="min-h-full flex flex-col">
        <ZodJitless />
        {children}
        <Toaster theme="light" richColors position="top-center" />
      </body>
    </html>
  );
}
