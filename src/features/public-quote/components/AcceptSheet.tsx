"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatMoney } from "@/lib/money";

const schema = z.object({
  name: z.string().trim().min(2, "Please type your full name").max(120, "Keep it under 120 characters"),
});

/** "Type your full name to accept". The parent sends it with the total on screen. */
export function AcceptSheet({
  open,
  onOpenChange,
  total,
  packagePrice,
  advance,
  pending,
  onAccept,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  total: number;
  packagePrice: boolean;
  advance: number | null;
  pending: boolean;
  onAccept: (name: string) => void;
}) {
  const { register, handleSubmit, formState } = useForm<{ name: string }>({
    resolver: zodResolver(schema),
    defaultValues: { name: "" },
  });

  return (
    <Sheet open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-3xl px-5 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <SheetHeader className="p-0">
          <SheetTitle className="font-serif text-2xl">Accept &amp; book</SheetTitle>
          <SheetDescription>
            You&apos;re accepting this quote at <strong className="text-foreground">{formatMoney(total)}</strong>
            {packagePrice && " (incl. GST)"}.
            {advance !== null && advance > 0 && (
              <>
                {" "}Next, you can pay the advance of <strong className="text-foreground">{formatMoney(advance)}</strong>.
              </>
            )}
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={handleSubmit((v) => onAccept(v.name.trim()))} noValidate className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="accept-name">Type your full name to accept</Label>
            <Input
              id="accept-name"
              autoComplete="name"
              autoCapitalize="words"
              className="h-12 text-base"
              {...register("name")}
              aria-invalid={!!formState.errors.name}
            />
            {formState.errors.name && (
              <p className="text-xs text-destructive" role="alert">
                {formState.errors.name.message}
              </p>
            )}
          </div>
          <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Accept &amp; book
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
