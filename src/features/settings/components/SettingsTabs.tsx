import { TabNav } from "@/components/app/TabNav";

const TABS = [
  { href: "/app/settings/studio", label: "Studio" },
  { href: "/app/settings/services", label: "Services & crew roles" },
  { href: "/app/settings/deliverables", label: "Deliverables" },
  { href: "/app/settings/packages", label: "Packages" },
  { href: "/app/settings/payments", label: "Payment split" },
  { href: "/app/settings/team", label: "Team access" },
];

export function SettingsTabs() {
  return <TabNav items={TABS} />;
}
