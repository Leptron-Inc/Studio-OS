"use client";

import { Download } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";

/** QR code for a URL, rendered in the browser, with a PNG download. */
export function QrDownload({
  value,
  fileName,
  size = 160,
}: {
  value: string;
  fileName: string;
  size?: number;
}) {
  const [qr, setQr] = useState<{ value: string; dataUrl: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    // 1024px PNG so it prints sharply on a standee or visiting card
    QRCode.toDataURL(value, { width: 1024, margin: 2, color: { dark: "#0F5D4A" } })
      .then((dataUrl) => {
        if (!cancelled) setQr({ value, dataUrl });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [value]);

  const dataUrl = qr?.value === value ? qr.dataUrl : null;

  return (
    <div className="flex flex-col items-start gap-3">
      <div
        className="flex items-center justify-center rounded-lg border bg-white p-2"
        style={{ width: size, height: size }}
      >
        {dataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- data URL, nothing to optimise
          <img src={dataUrl} alt="QR code for the enquiry form" className="size-full" />
        ) : (
          <div className="size-full animate-pulse rounded bg-muted" />
        )}
      </div>
      {dataUrl ? (
        <a href={dataUrl} download={fileName} className={buttonVariants({ variant: "outline" })}>
          <Download />
          Download QR
        </a>
      ) : (
        <Button variant="outline" disabled>
          <Download />
          Download QR
        </Button>
      )}
    </div>
  );
}
