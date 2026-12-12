"use client";

import { useEffect, useRef } from "react";
import { formatCount, type CountFormat } from "./countFormat";

/**
 * A number that counts up from 0 once on mount. The server renders the final value (so no script, no layout shift and no wrong
 * number for a crawler or a screen reader); the browser only animates the text. Skipped for prefers-reduced-motion.
 */
export function CountUp({ value, format = "int", className }: { value: number; format?: CountFormat; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const text = formatCount(value, format);
  useEffect(() => {
    const el = ref.current;
    if (!el || value <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const start = performance.now();
    const duration = 900;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      el.textContent = p < 1 ? formatCount(value * (1 - Math.pow(1 - p, 3)), format) : text;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      el.textContent = text;
    };
  }, [value, format, text]);
  // key: a changed value remounts the span, so React never patches a text node the animation replaced
  return (
    <span key={text} ref={ref} className={className} style={{ display: "inline-block", minWidth: `${text.length}ch` }}>
      {text}
    </span>
  );
}
