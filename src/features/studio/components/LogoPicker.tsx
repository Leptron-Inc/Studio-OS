"use client";

import { ImageIcon } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { checkLogoFile, LOGO_ACCEPT } from "../logo";

/** Square logo preview with Upload/Change and Remove. Validates type + size before handing the file up. */
export function LogoPicker({
  previewUrl,
  onSelect,
  onRemove,
  disabled,
}: {
  previewUrl: string | null;
  onSelect: (file: File) => void;
  onRemove?: () => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex items-center gap-4">
      <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted/40">
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- blob: preview or Supabase public URL
          <img src={previewUrl} alt="Studio logo" className="size-full object-contain" />
        ) : (
          <ImageIcon className="size-6 text-muted-foreground" />
        )}
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            {previewUrl ? "Change" : "Upload logo"}
          </Button>
          {previewUrl && onRemove && (
            <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={onRemove}>
              Remove
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">PNG, JPG or WebP, up to 2 MB</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={LOGO_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          const problem = checkLogoFile(file);
          if (problem) {
            toast.error(problem);
            return;
          }
          onSelect(file);
        }}
      />
    </div>
  );
}
