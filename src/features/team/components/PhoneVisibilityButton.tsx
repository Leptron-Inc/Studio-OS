"use client";

import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setPhoneVisibility } from "../actions";

/** Eye toggle: is this person's phone shown to clients in their portal? */
export function PhoneVisibilityButton({ id, visible, hasPhone }: { id: string; visible: boolean; hasPhone: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const label = visible ? "Phone is shown to clients. Tap to hide." : "Phone is hidden from clients. Tap to show.";
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-pressed={visible}
      aria-label={label}
      title={hasPhone ? label : "Add a phone number first"}
      disabled={pending || !hasPhone}
      onClick={() =>
        start(async () => {
          const res = await setPhoneVisibility(id, !visible);
          if (!res.ok) return void toast.error(res.error);
          toast.success(visible ? "Phone hidden from clients" : "Phone shown to clients");
          router.refresh();
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" /> : visible ? <Eye className="text-primary" /> : <EyeOff />}
    </Button>
  );
}
