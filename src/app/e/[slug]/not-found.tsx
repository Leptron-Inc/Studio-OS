import { SearchX } from "lucide-react";
import { NoticePage } from "@/components/app/NoticePage";

export default function EnquiryNotFound() {
  return (
    <NoticePage
      serif
      icon={SearchX}
      title="This enquiry link doesn't exist"
      description="Please check the link with the studio. It may have a small typo, or the studio may have changed it."
    />
  );
}
