import { TabNav } from "@/components/app/TabNav";

/** Section tabs. Payments, Expenses & payouts and Notes are owner/manager only. */
export function ProjectTabs({ id, money }: { id: string; money: boolean }) {
  const base = `/app/projects/${id}`;
  const tabs = [
    { href: base, label: "Overview", exact: true },
    { href: `${base}/events`, label: "Events" },
    { href: `${base}/crew`, label: "Crew" },
    { href: `${base}/deliverables`, label: "Deliverables" },
    ...(money ? [{ href: `${base}/payments`, label: "Payments" }, { href: `${base}/expenses`, label: "Expenses & payouts" }] : []),
    { href: `${base}/footage`, label: "Footage" },
    { href: `${base}/requests`, label: "Requests" },
    ...(money ? [{ href: `${base}/notes`, label: "Notes" }] : []),
  ];
  return <TabNav items={tabs} />;
}
