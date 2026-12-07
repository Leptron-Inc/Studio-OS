import { SearchX } from "lucide-react";

/** Same page for unknown, mistyped, reset, switched-off and cancelled links: nothing to tell them apart. */
export default function PortalNotFound() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <div className="mb-2 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <SearchX className="size-6" />
      </div>
      <h1 className="font-serif text-2xl font-semibold">This link doesn&apos;t work</h1>
      <p className="text-sm text-muted-foreground">
        Please check it with your studio. They can send you the latest link on WhatsApp.
      </p>
    </main>
  );
}
