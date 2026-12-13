import { Mail, MapPin, Phone } from "lucide-react";
import { WhatsAppButton } from "@/components/app/WhatsAppButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPhone } from "@/lib/phone";
import { projectHello } from "@/lib/whatsapp";

type Client = { name: string; partner_name: string | null; phone: string | null; email: string | null; city: string | null };

/** Couple's details with one-tap WhatsApp (owner/manager only). */
export function ClientCard({ client, studioName, next }: { client: Client | null; studioName: string; next: { name: string; date: string | null } | null }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Client</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {client ? (
          <>
            <p className="text-base font-medium">{[client.name, client.partner_name].filter(Boolean).join(" & ")}</p>
            <ul className="flex flex-col gap-1.5 text-sm">
              {client.phone && (
                <li className="flex items-center gap-2">
                  <Phone className="size-4 text-muted-foreground" />
                  <a href={`tel:${client.phone}`} className="hover:underline">
                    {formatPhone(client.phone)}
                  </a>
                </li>
              )}
              {client.email && (
                <li className="flex min-w-0 items-center gap-2">
                  <Mail className="size-4 shrink-0 text-muted-foreground" />
                  <a href={`mailto:${client.email}`} className="break-all hover:underline">
                    {client.email}
                  </a>
                </li>
              )}
              {client.city && (
                <li className="flex items-center gap-2">
                  <MapPin className="size-4 text-muted-foreground" />
                  {client.city}
                </li>
              )}
            </ul>
            <WhatsAppButton href={projectHello(client, { name: studioName }, next)} className="w-full sm:w-fit">
              Message on WhatsApp
            </WhatsAppButton>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">No client linked to this project.</p>
        )}
      </CardContent>
    </Card>
  );
}
