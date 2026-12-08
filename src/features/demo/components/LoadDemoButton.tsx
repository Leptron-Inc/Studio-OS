"use client";

import { Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { loadDemoWedding } from "../actions";

export function LoadDemoButton({ variant = "default" }: { variant?: "default" | "outline" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant={variant}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await loadDemoWedding();
          if (!res.ok) return void toast.error(res.error);
          toast.success("Demo wedding loaded. Have a look around, then remove it when you're done.");
          router.refresh();
        })
      }
    >
      <Sparkles />
      {pending ? "Loading…" : "Load demo wedding"}
    </Button>
  );
}
