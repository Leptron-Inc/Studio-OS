import Link from "next/link";
import { Button } from "@/components/ui/button";

// Placeholder landing page; the real one is built on day 13.
export default function Home() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-4 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Studio OS</h1>
      <p className="mt-2 mb-6 text-muted-foreground">
        Run every wedding, from first enquiry to final payment.
      </p>
      <Button nativeButton={false} render={<Link href="/login" />}>
        Sign in
      </Button>
    </main>
  );
}
