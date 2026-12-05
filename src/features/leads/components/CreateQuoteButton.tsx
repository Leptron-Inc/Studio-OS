"use client";

import { FileText, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createQuoteFromLead } from "@/features/quotes/actions";

/** Creates a draft quote for this enquiry and opens the builder. */
export function CreateQuoteButton({ leadId, variant = "default" }: { leadId: string; variant?: "default" | "outline" }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <Button
      variant={variant}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await createQuoteFromLead({ leadId });
          if (!res.ok) return void toast.error(res.error);
          router.push(`/app/quotes/${res.data.id}`);
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" /> : <FileText />}
      Create quote
    </Button>
  );
}
