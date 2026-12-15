import { FileQuestion } from "lucide-react";
import { LinkButton } from "@/components/app/LinkButton";
import { NoticePage } from "@/components/app/NoticePage";

/** Any URL no route matches, signed in or out. */
export default function NotFound() {
  return (
    <NoticePage icon={FileQuestion} title="Page not found" description="This page doesn't exist, or the link has a typo.">
      <LinkButton href="/app">Back to Studio OS</LinkButton>
    </NoticePage>
  );
}
