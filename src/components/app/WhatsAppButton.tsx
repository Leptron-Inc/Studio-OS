import { MessageCircle } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Variant = NonNullable<Parameters<typeof buttonVariants>[0]>["variant"];
type Size = NonNullable<Parameters<typeof buttonVariants>[0]>["size"];

/**
 * One-tap WhatsApp with a prefilled message. `href` comes from a template in
 * src/lib/whatsapp.ts; null (no usable phone) renders a disabled button.
 */
export function WhatsAppButton({
  href,
  children = "WhatsApp",
  variant = "outline",
  size = "default",
  className,
  onClick,
  disabledReason = "No phone number",
}: {
  href: string | null;
  children?: ReactNode;
  variant?: Variant;
  size?: Size;
  className?: string;
  onClick?: ComponentProps<"a">["onClick"];
  disabledReason?: string;
}) {
  if (!href) {
    return (
      <Button variant={variant} size={size} className={className} disabled title={disabledReason}>
        <MessageCircle />
        {children}
      </Button>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      className={cn(buttonVariants({ variant, size }), className)}
    >
      <MessageCircle />
      {children}
    </a>
  );
}
