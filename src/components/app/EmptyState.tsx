import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Empty list: an icon, one sentence, and one clear action (passed as children). */
export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-muted-foreground/30 px-6 py-10 text-center">
      {Icon && (
        <div className="mb-3 flex size-11 items-center justify-center rounded-full border bg-subcard text-foreground">
          <Icon className="size-5" />
        </div>
      )}
      <h3 className="text-base font-medium">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      )}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
