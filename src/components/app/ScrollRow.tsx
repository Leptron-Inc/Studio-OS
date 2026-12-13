"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Phones (under 640px): one row that scrolls sideways with a fade on the side that has more. From 640px the controls wrap onto tidy rows; nothing is hidden or faded. */
export function ScrollRow({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const [less, setLess] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      setMore(el.scrollWidth - el.scrollLeft - el.clientWidth > 4);
      setLess(el.scrollLeft > 4);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, []);
  return (
    <div
      ref={ref}
      className={cn("-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&>*]:shrink-0", more && "max-sm:mask-r-from-90%", less && "max-sm:mask-l-from-90%", className)}
    >
      {children}
    </div>
  );
}
