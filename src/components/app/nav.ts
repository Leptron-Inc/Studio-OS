import {
  CalendarDays,
  Camera,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  MessageSquareMore,
  Settings,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { MemberRole } from "@/features/studio/queries";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Roles that see this item. Crew never see money pages. */
  roles: MemberRole[];
  /** Heading the item sits under in the sidebar */
  section: "Main" | "Operations" | "Money";
};

const ALL: MemberRole[] = ["owner", "manager", "crew"];
const MONEY: MemberRole[] = ["owner", "manager"];

// PRD order: Dashboard · Enquiries · Projects · Calendar · Post-production ·
// Client requests · Team · Finances · Settings
export const NAV_ITEMS: NavItem[] = [
  { section: "Main", label: "Dashboard", href: "/app", icon: LayoutDashboard, roles: ALL },
  { section: "Main", label: "Enquiries", href: "/app/enquiries", icon: Inbox, roles: MONEY },
  { section: "Main", label: "Projects", href: "/app/projects", icon: FolderKanban, roles: ALL },
  { section: "Main", label: "Calendar", href: "/app/calendar", icon: CalendarDays, roles: ALL },
  { section: "Operations", label: "Post-production", href: "/app/post-production", icon: Camera, roles: ALL },
  { section: "Operations", label: "Client requests", href: "/app/requests", icon: MessageSquareMore, roles: ALL },
  { section: "Operations", label: "Team", href: "/app/team", icon: Users, roles: MONEY },
  { section: "Money", label: "Finances", href: "/app/finances", icon: Wallet, roles: MONEY },
  { section: "Main", label: "Settings", href: "/app/settings", icon: Settings, roles: MONEY },
];

export function navForRole(role: MemberRole): NavItem[] {
  return NAV_ITEMS.filter((i) => i.roles.includes(role));
}
