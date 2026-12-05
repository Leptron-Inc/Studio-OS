import { HardDrive } from "lucide-react";
import { ComingSoon } from "@/features/projects/components/ComingSoon";

export default function FootagePage() {
  return (
    <ComingSoon
      icon={HardDrive}
      title="Footage"
      description="For each event and crew slot: where the cards were copied, remarks, and a recorded tick, with progress like 12/14."
    />
  );
}
