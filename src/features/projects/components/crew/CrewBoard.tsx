import { CalendarPlus } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/app/EmptyState";
import { buttonVariants } from "@/components/ui/button";
import type { CrewBoardData } from "../../crew/queries";
import { EventCrewCard } from "./EventCrewCard";

/** Crew tab: every event with its slots. Owners/managers assign; crew just see who is on what. */
export function CrewBoard({ board }: { board: CrewBoardData }) {
  if (board.events.length === 0) {
    return (
      <EmptyState icon={CalendarPlus} title="Add an event first" description="Crew slots belong to events: add the Haldi, Sangeet, Wedding and the rest, then staff them here.">
        {board.manager && (
          <Link href={`/app/projects/${board.projectId}/events`} className={buttonVariants()}>
            Go to Events
          </Link>
        )}
      </EmptyState>
    );
  }
  return (
    <ol className="flex flex-col gap-3">
      {board.events.map((e) => (
        <EventCrewCard key={e.id} event={e} members={board.members} roles={board.roles} manager={board.manager} />
      ))}
    </ol>
  );
}
