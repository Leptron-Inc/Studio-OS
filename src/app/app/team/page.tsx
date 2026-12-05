import type { Metadata } from "next";
import { PageHeader } from "@/components/app/PageHeader";
import { TeamView } from "@/features/team/components/TeamView";
import { getTeam } from "@/features/team/queries";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const { members, roles, loadError } = await getTeam();
  return (
    <>
      <PageHeader title="Team" description="Your in-house crew and freelancers. Day rates and phone numbers are visible to owners and managers only." />
      {loadError ? <p className="text-sm text-destructive">{loadError} Please refresh.</p> : <TeamView members={members} roles={roles} />}
    </>
  );
}
