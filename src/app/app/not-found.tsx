import { FileQuestion } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { LinkButton } from "@/components/app/LinkButton";

/** Shown inside the app shell (sidebar stays) for missing pages and for pages a role may not open. */
export default function AppNotFound() {
  return (
    <div className="pt-6">
      <EmptyState icon={FileQuestion} title="Page not found" description="This page doesn't exist, or you don't have access to it.">
        <LinkButton href="/app">
          Back to dashboard
        </LinkButton>
      </EmptyState>
    </div>
  );
}
