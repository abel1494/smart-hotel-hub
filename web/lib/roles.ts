import { ConciergeBell, type LucideIcon } from "lucide-react";
import type { StaffRole } from "@/lib/types";

export interface NavItem {
  href: string;
  label: string;
  icon: string;
  lucideIcon?: LucideIcon;
  roles: StaffRole[];
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Overview", icon: "dashboard", roles: ["admin", "front_office"] },
  { href: "/rooms", label: "Rooms & Stays", icon: "king_bed", roles: ["admin", "front_office"] },
  { href: "/orders", label: "Orders", icon: "restaurant_menu", roles: ["admin", "kitchen"] },
  {
    href: "/menu",
    label: "Catalog",
    icon: "restaurant",
    lucideIcon: ConciergeBell,
    roles: ["admin", "front_office", "kitchen"],
  },
  { href: "/facilities", label: "Facilities", icon: "spa", roles: ["admin", "front_office"] },
  { href: "/folio", label: "Folio", icon: "receipt_long", roles: ["admin", "front_office"] },
];

export const ROLE_LABELS: Record<string, string> = {
  admin: "Administrator",
  front_office: "Front Office",
  kitchen: "Kitchen",
  housekeeping: "Housekeeping",
  runner: "Runner",
  facility_guard: "Facility Guard",
};

export function homeForRole(role: StaffRole) {
  if (role === "kitchen") return "/orders";
  if (role === "admin" || role === "front_office") return "/";
  return "/login";
}

export function canAccess(role: StaffRole, pathname: string) {
  const item = NAV_ITEMS.find((nav) => nav.href === pathname);
  if (!item) return role === "admin";
  return item.roles.includes(role);
}

export function canManageMenu(role: StaffRole) {
  return role === "admin" || role === "kitchen";
}

export function canManageFacilities(role: StaffRole) {
  return role === "admin";
}

export function canManageOps(role: StaffRole) {
  return role === "admin" || role === "front_office";
}
