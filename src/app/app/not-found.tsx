import { FileQuestion } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/app/EmptyState";
import { Button } from "@/components/ui/button";

/** Shown inside the app shell (sidebar stays) for missing pages and for pages a role may not open. */
export default function AppNotFound() {
  return (
    <div className="pt-6">
      <EmptyState icon={FileQuestion} title="Page not found" description="This page doesn't exist, or you don't have access to it.">
        <Button nativeButton={false} render={<Link href="/app" />}>
          Back to dashboard
        </Button>
      </EmptyState>
    </div>
  );
}
