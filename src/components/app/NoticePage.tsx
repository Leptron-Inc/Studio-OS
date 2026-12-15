import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A whole-page notice on the warm canvas: one white card with an icon chip, a heading, a sentence and (optionally) one action.
 * Used by the not-found pages and the rate-limit page. `serif` is for client-facing pages whose layout loads Fraunces (/q, /p, /e).
 */
export function NoticePage({
  icon: Icon,
  title,
  description,
  serif = false,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  serif?: boolean;
  children?: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-10">
      <div className="flex w-full flex-col items-center gap-3 rounded-card border bg-card px-6 py-8 text-center shadow-card">
        <span aria-hidden className="flex size-11 items-center justify-center rounded-full border bg-subcard text-foreground">
          <Icon className="size-5" />
        </span>
        <h1 className={cn("text-2xl font-semibold tracking-tight text-balance", serif && "font-serif")}>{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
        {children && <div className="mt-2">{children}</div>}
      </div>
    </main>
  );
}
