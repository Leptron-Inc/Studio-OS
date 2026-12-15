import { SearchX } from "lucide-react";
import { NoticePage } from "@/components/app/NoticePage";

/** Unknown link, switched-off page, cancelled project: all look the same on purpose. */
export default function PortalNotFound() {
  return (
    <NoticePage
      serif
      icon={SearchX}
      title="This link doesn't work"
      description="Please check it with your studio. They can send you the latest link on WhatsApp."
    />
  );
}
