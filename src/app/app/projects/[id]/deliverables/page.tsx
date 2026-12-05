import { Camera } from "lucide-react";
import { ComingSoon } from "@/features/projects/components/ComingSoon";

export default function DeliverablesPage() {
  return (
    <ComingSoon
      icon={Camera}
      title="Deliverables"
      description="Photos, films and albums for this wedding: who's editing, status, due date and the gallery link the couple sees."
    />
  );
}
