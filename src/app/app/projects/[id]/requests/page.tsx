import { MessageSquareMore } from "lucide-react";
import { ComingSoon } from "@/features/projects/components/ComingSoon";

export default function RequestsPage() {
  return (
    <ComingSoon
      icon={MessageSquareMore}
      title="Client requests"
      description="Requests the couple sends from their wedding page, or that you log for them, with who's handling each one."
    />
  );
}
