import type { Metadata } from "next";
import { PageHeader } from "@/components/app/PageHeader";
import { CalendarView } from "@/features/calendar/components/CalendarView";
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
    return <PageHeader title="Calendar" description="Your schedule is coming up in the next update." />;
  }
  const data = await getCalendar(params);
  return (
    <>
      <PageHeader title="Calendar" description="Every event, with crew status. Red means a clash." />
      <CalendarView data={data} params={params} />
    </>
  );
}
