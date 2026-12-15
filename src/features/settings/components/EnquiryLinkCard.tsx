import { ExternalLink } from "lucide-react";
import { CopyButton } from "@/components/app/CopyButton";
import { QrDownload } from "@/components/app/QrDownload";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { enquiryFormUrl } from "@/lib/slug";

export function EnquiryLinkCard({ slug }: { slug: string }) {
  const url = enquiryFormUrl(slug);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Enquiry form</CardTitle>
        <CardDescription>
          Put this link in your Instagram bio and WhatsApp catalogue. Enquiries land in Enquiries.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-3">
          <p className="truncate rounded-md border bg-muted/40 px-3 py-2 font-mono text-sm">{url}</p>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={url} />
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ variant: "ghost" })}
            >
              <ExternalLink />
              Open
            </a>
          </div>
        </div>
        <QrDownload value={url} fileName={`${slug}-enquiry-qr.png`} size={140} />
      </CardContent>
    </Card>
  );
}
