"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";

const schema = z.object({
  message: z.string().trim().min(5, "Tell the studio what you'd like to change").max(4000, "Keep it under 4000 characters"),
});

export function ChangesSheet({
  open,
  onOpenChange,
  studioName,
  pending,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studioName: string;
  pending: boolean;
  onSubmit: (message: string) => void;
}) {
  const { register, handleSubmit, formState } = useForm<{ message: string }>({
    resolver: zodResolver(schema),
    defaultValues: { message: "" },
  });

  return (
    <Sheet open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-3xl px-5 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <SheetHeader className="p-0">
          <SheetTitle className="font-serif text-2xl">Request changes</SheetTitle>
          <SheetDescription>Tell {studioName} what you&apos;d like to change. They&apos;ll update the quote and get back to you.</SheetDescription>
        </SheetHeader>
        <form onSubmit={handleSubmit((v) => onSubmit(v.message.trim()))} noValidate className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="changes-message">Your message</Label>
            <Textarea
              id="changes-message"
              rows={5}
              placeholder="e.g. Can we add a drone for the wedding and drop the Haldi?"
              className="text-base"
              {...register("message")}
              aria-invalid={!!formState.errors.message}
            />
            {formState.errors.message && (
              <p className="text-xs text-destructive" role="alert">
                {formState.errors.message.message}
              </p>
            )}
          </div>
          <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Send to {studioName}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
