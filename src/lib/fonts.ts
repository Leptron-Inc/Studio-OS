import { Fraunces } from "next/font/google";

/**
 * Serif for headings on client-facing pages only (/q, /p, /e). It's loaded by those layouts, not
 * the root layout, so the studio app and the marketing pages never download it. One family, the
 * variable font, with next/font's size-adjusted fallback so the swap doesn't shift the layout.
 */
export const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap", adjustFontFallback: true });
