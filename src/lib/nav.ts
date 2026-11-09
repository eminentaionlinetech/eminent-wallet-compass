import {
  ArrowLeftRight,
  BarChart3,
  LayoutDashboard,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react";

export type Role = "user" | "admin";
export type AppMode = "test" | "live";

export type NavItem = {
  to: "/" | "/transactions" | "/analytics" | "/profile" | "/admin";
  label: string;
  icon: LucideIcon;
  adminOnly?: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/profile", label: "Profile", icon: UserRound },
  { to: "/admin", label: "Admin", icon: ShieldCheck, adminOnly: true },
];

/** Admin links are only shown to admins. */
export function getNavItems(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.adminOnly || role === "admin");
}

export function isNavActive(itemTo: NavItem["to"], pathname: string): boolean {
  if (itemTo === "/") return pathname === "/";
  return pathname === itemTo || pathname.startsWith(`${itemTo}/`);
}

export function parseRole(value: string | null | undefined): Role {
  return value === "admin" ? "admin" : "user";
}
