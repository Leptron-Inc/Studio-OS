import type { Metadata } from "next";
import { PageHeader } from "@/components/app/PageHeader";
import { CrewAgenda } from "@/features/calendar/components/CrewAgenda";
import { CalendarView } from "@/features/calendar/components/CalendarView";
import { getCrewAgenda } from "@/features/calendar/crewAgenda";
import { getCalendar } from "@/features/calendar/queries";
import { parseCalendarParams } from "@/features/calendar/schemas";
import { getCurrentStudio } from "@/features/studio/queries";
import { todayIST } from "@/lib/dates";

export const metadata: Metadata = { title: "Calendar" };

export default async function CalendarPage({ searchParams }: PageProps<"/app/calendar">) {
  const { role } = await getCurrentStudio();
  const params = parseCalendarParams(await searchParams, todayIST());
  const manager = role === "owner" || role === "manager";
  if (!manager) {
    return (
      <>
        <PageHeader title="My schedule" description="Your upcoming events." />
        <CrewAgenda result={await getCrewAgenda()} />
      </>
    );
  }
  const data = await getCalendar(params);
  return (
    <>
      <PageHeader title="Calendar" description="Every event, with crew status. Red means a clash." />
      <CalendarView data={data} params={params} />
    </>
  );
}
