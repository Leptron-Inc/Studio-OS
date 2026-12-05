import { Users } from "lucide-react";
import { ComingSoon } from "@/features/projects/components/ComingSoon";

export default function CrewPage() {
  return (
    <ComingSoon
      icon={Users}
      title="Crew"
      description="Assign a team member to each crew slot, with a red warning when someone is already booked that day, and send call sheets on WhatsApp."
    />
  );
}
