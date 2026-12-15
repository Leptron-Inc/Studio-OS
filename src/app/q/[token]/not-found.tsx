import { SearchX } from "lucide-react";
import { NoticePage } from "@/components/app/NoticePage";

export default function QuoteNotFound() {
  return (
    <NoticePage
      serif
      icon={SearchX}
      title="This quote link doesn't work"
      description="Please check the link with your studio. It may have a typo, or the quote may not be ready yet."
    />
  );
}
