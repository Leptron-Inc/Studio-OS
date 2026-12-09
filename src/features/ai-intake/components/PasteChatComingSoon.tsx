import { MessageSquareText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const PASTE_CHAT_BLURB = "Paste a WhatsApp chat and we'll fill in the enquiry for you.";

/**
 * Shown to owners and managers while "Paste a chat" is switched off (AI_INTAKE_ENABLED is not 1).
 * It is a disabled button: no dialog, no server action, nothing is sent anywhere. When the flag is turned on,
 * the page renders the real PasteChatButton instead. The caller decides who sees it (the page is owner/manager only).
 */
export function PasteChatComingSoon() {
  return (
    <>
      <span className="inline-flex items-center gap-2" title={PASTE_CHAT_BLURB}>
        <Button variant="outline" disabled aria-describedby="paste-chat-blurb" data-testid="paste-chat-coming-soon">
          <MessageSquareText /> Paste a chat
        </Button>
        <Badge variant="secondary" className="text-xs">Coming soon</Badge>
      </span>
      <p id="paste-chat-blurb" className="order-last w-0 min-w-full basis-full text-xs text-muted-foreground xl:text-right">
        {PASTE_CHAT_BLURB}
      </p>
    </>
  );
}
