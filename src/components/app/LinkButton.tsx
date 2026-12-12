import Link from "next/link";
import type { ComponentProps } from "react";
import type { VariantProps } from "class-variance-authority";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * A link that looks like a Button. It is a plain <a> (next/link): no role="button", no tabindex, Enter follows it and Space does
 * not, as for any link. Never write <Button render={<Link />} nativeButton={false}>: Base UI then gives the <a> role="button",
 * so screen readers announce a button and getByRole("link") misses it (a unit test fails on that pattern).
 */
export function LinkButton({ variant, size, className, ...props }: ComponentProps<typeof Link> & VariantProps<typeof buttonVariants>) {
  return <Link data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}
