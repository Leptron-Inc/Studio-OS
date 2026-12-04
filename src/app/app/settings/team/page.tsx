import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TeamAccessList } from "@/features/settings/components/TeamAccessList";
import { listMembers } from "@/features/settings/queries";

export const metadata: Metadata = { title: "Team access" };

export default async function TeamAccessSettingsPage() {
  const { members, myRole } = await listMembers();
  const isOwner = myRole === "owner";

  return (
    <div className="max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle>Who can log in</CardTitle>
          <CardDescription>
            Owners and managers see everything. Crew only see their schedule and deliverables, never
            money. {isOwner ? "Only owners can change roles." : "Ask an owner to change roles."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TeamAccessList members={members} canManage={isOwner} />
          <p className="mt-4 rounded-lg bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
            Inviting people by email is coming soon. Add your crew in Team to schedule them now; they
            don&apos;t need a login.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
