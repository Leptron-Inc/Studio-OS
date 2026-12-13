"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** A single row of controls. If they do not fit they scroll sideways with a fade on the side that has more; they never wrap. */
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
      className={cn("-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&>*]:shrink-0", more && "mask-r-from-90%", less && "mask-l-from-90%", className)}
    >
      {children}
    </div>
  );
}
