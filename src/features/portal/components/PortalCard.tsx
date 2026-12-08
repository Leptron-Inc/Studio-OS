"use client";

import { ExternalLink, Link2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { CopyButton } from "@/components/app/CopyButton";
import { WhatsAppButton } from "@/components/app/WhatsAppButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { resetPortalLink, setPortalEnabled } from "../studioActions";

/** The client's wedding page: link, copy, WhatsApp, switch it off, or issue a new link. Owner/manager only. */
export function PortalCard({
  projectId, enabled, isDemo = false, url, whatsappUrl,
}: { projectId: string; enabled: boolean; isDemo?: boolean; url: string | null; whatsappUrl: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState<"disable" | "reset" | "enable-demo" | null>(null);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done: string) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return void toast.error(res.error ?? "Something went wrong");
      toast.success(done);
      router.refresh();
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Link2 className="size-4" /> Client page</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <span id="portal-switch-label" className="text-sm font-medium">{enabled ? "On: the couple can open it" : "Off: the link shows \"doesn't work\""}</span>
          <button
            type="button" role="switch" aria-checked={enabled} aria-labelledby="portal-switch-label" disabled={pending}
            onClick={() => (enabled ? setConfirm("disable") : isDemo ? setConfirm("enable-demo") : run(() => setPortalEnabled({ project_id: projectId, enabled: true }), "Client page is on"))}
            className={cn("relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none disabled:opacity-60 pointer-coarse:h-8 pointer-coarse:w-14", enabled ? "bg-primary" : "bg-chart-track")}
          >
            <span className={cn("inline-block size-5 rounded-full bg-white shadow-button transition-transform pointer-coarse:size-7", enabled ? "translate-x-[1.125rem] pointer-coarse:translate-x-[1.625rem]" : "translate-x-0.5")} />
          </button>
        </div>
        {enabled && url ? (
          <>
            <p className="text-sm break-all text-muted-foreground" data-testid="portal-url">{url}</p>
            <div className="flex flex-wrap gap-2">
              <CopyButton value={url} />
              <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg border bg-white px-3 text-sm font-medium hover:bg-muted pointer-coarse:h-11">
                Preview <ExternalLink className="size-3.5" />
              </a>
              <WhatsAppButton href={whatsappUrl} disabledReason="No client phone number">Send on WhatsApp</WhatsAppButton>
            </div>
          </>
        ) : enabled ? (
          <p className="text-sm text-muted-foreground">The app address isn&apos;t configured (NEXT_PUBLIC_APP_URL), so there is no link to show.</p>
        ) : null}
        <Button variant="outline" disabled={pending} onClick={() => setConfirm("reset")} className="w-full sm:w-fit">Reset client link</Button>
      </CardContent>
      <ConfirmDialog
        open={confirm === "enable-demo"} onOpenChange={(o) => !o && setConfirm(null)}
        title="Switch on the page for the demo wedding?"
        description="This wedding is sample data. The page would show your studio's real UPI ID and payment button next to made-up amounts. Anyone with the link could see it. Only switch it on to look at it yourself."
        confirmLabel="Switch on anyway" confirmVariant="destructive"
        onConfirm={() => run(() => setPortalEnabled({ project_id: projectId, enabled: true }), "Client page is on (demo)")}
      />
      <ConfirmDialog
        open={confirm === "disable"} onOpenChange={(o) => !o && setConfirm(null)}
        title="Switch off the client page?"
        description={"The couple will see \"This link doesn't work\" until you switch it back on. Their link stays the same."}
        confirmLabel="Switch off" confirmVariant="destructive"
        onConfirm={() => run(() => setPortalEnabled({ project_id: projectId, enabled: false }), "Client page is off")}
      />
      <ConfirmDialog
        open={confirm === "reset"} onOpenChange={(o) => !o && setConfirm(null)}
        title="Reset the client link?"
        description="The old link stops working straight away, including any copy already sent in a WhatsApp chat. You'll need to send the new link to the couple."
        confirmLabel="Reset link" confirmVariant="destructive"
        onConfirm={() => run(() => resetPortalLink({ project_id: projectId }), "New link ready. Send it to the couple.")}
      />
    </Card>
  );
}
