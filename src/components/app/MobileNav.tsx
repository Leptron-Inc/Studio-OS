"use client";

import { useState, type ReactNode } from "react";
import { MenuIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { NavLinks } from "./NavLinks";

/** Phone/tablet nav: the same panel as the desktop sidebar, as a floating left drawer. */
export function MobileNav({ hrefs, header, footer, counts }: { hrefs: string[]; header: ReactNode; footer: ReactNode; counts?: Record<string, number> }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="outline" size="icon" className="lg:hidden" aria-label="Open menu" />}>
        <MenuIcon className="size-4" />
      </SheetTrigger>
      <SheetContent
        side="left"
        showCloseButton={false}
        className="data-[side=left]:inset-y-3 data-[side=left]:left-3 data-[side=left]:h-auto data-[side=left]:w-[min(260px,calc(100vw-1.5rem))] data-[side=left]:rounded-sidebar data-[side=left]:border data-[side=left]:border-white data-[side=left]:bg-sidebar data-[side=left]:p-[5px] data-[side=left]:shadow-sidebar"
      >
        <SheetTitle className="sr-only">Studio OS menu</SheetTitle>
        <SheetDescription className="sr-only">Navigate between pages</SheetDescription>
        <div className="flex h-full min-h-0 flex-col gap-3 p-2">
          {header}
          <div className="min-h-0 flex-1 overflow-y-auto">
            <NavLinks hrefs={hrefs} group="main" onNavigate={close} counts={counts} />
          </div>
          <NavLinks hrefs={hrefs} group="bottom" onNavigate={close} />
          {footer}
        </div>
      </SheetContent>
    </Sheet>
  );
}
