"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { setStudioLogo } from "@/features/studio/actions";
import { LogoPicker } from "@/features/studio/components/LogoPicker";
import { uploadStudioLogo } from "@/features/studio/uploadLogo";

/** Uploads/removes immediately, separate from the details form's Save. */
export function StudioLogoField({ studioId, logoUrl }: { studioId: string; logoUrl: string | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);

  function upload(file: File) {
    startTransition(async () => {
      const up = await uploadStudioLogo(studioId, file);
      const res = up.ok ? await setStudioLogo({ path: up.path }) : up;
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Logo updated");
      router.refresh();
    });
  }

  function remove() {
    startTransition(async () => {
      const res = await setStudioLogo({ path: null });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Logo removed");
      router.refresh();
    });
  }

  return (
    <>
      <LogoPicker
        previewUrl={logoUrl}
        disabled={pending}
        onSelect={upload}
        onRemove={() => setConfirmOpen(true)}
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Remove your logo?"
        description="Quote links and the client portal will show your studio name instead."
        confirmLabel="Remove"
        onConfirm={remove}
      />
    </>
  );
}
