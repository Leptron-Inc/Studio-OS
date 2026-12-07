"use client";

import { ExternalLink, Link2, Loader2, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { updateDeliverable } from "../actions";
import { galleryUrlSchema } from "../schemas";

/** Gallery link: opens in a new tab; owner/manager paste or clear it in a small dialog. */
export function GalleryLinkButton({ id, name, url, editable }: { id: string; name: string; url: string | null; editable: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(url ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(next: string) {
    const parsed = galleryUrlSchema.safeParse(next);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the link.");
      return;
    }
    setSaving(true);
    const res = await updateDeliverable(id, { gallery_url: next });
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    toast.success(parsed.data ? "Gallery link saved" : "Gallery link removed");
    setOpen(false);
    router.refresh();
  }

  return (
    <div className="flex items-center gap-1">
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          aria-label={`Open gallery for ${name}`}
        >
          Open <ExternalLink className="size-3.5" aria-hidden />
        </a>
      )}
      {editable && (
        <Button
          type="button"
          variant={url ? "ghost" : "outline"}
          size={url ? "icon-sm" : "sm"}
          aria-label={url ? `Edit gallery link for ${name}` : `Add gallery link for ${name}`}
          onClick={() => {
            setValue(url ?? "");
            setError(null);
            setOpen(true);
          }}
        >
          {url ? <Pencil /> : (<><Link2 /> Add link</>)}
        </Button>
      )}
      {!editable && !url && <span className="text-sm text-muted-foreground">No link</span>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Gallery link</DialogTitle>
            <DialogDescription>Paste the link to {name}. Clients see it in their portal when the deliverable is visible to them.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Input
              type="url"
              inputMode="url"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
              }}
              placeholder="https://"
              aria-label="Gallery link"
              aria-invalid={error ? true : undefined}
              maxLength={2000}
              autoFocus
            />
            {error && (
              <p className="text-xs text-destructive" role="alert">
                {error}
              </p>
            )}
          </div>
          <DialogFooter>
            {url && (
              <Button variant="ghost" onClick={() => void save("")} disabled={saving} className="sm:mr-auto">
                Remove link
              </Button>
            )}
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void save(value)} disabled={saving || value.trim() === ""}>
              {saving && <Loader2 className="animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
