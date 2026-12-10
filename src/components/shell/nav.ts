import type { Permission } from "@/lib/rbac";

export type NavKey =
  | "overview" | "tree" | "me" | "clients" | "prospects" | "tasks" | "systems" | "risks" | "assessments"
  | "time" | "capacity" | "opportunities" | "reports" | "alerts" | "users" | "settings";

export type NavItem = { key: NavKey; href: string; perm?: Permission };

/** Order matches the specified Hebrew menu. Groups are visual only. */
export const NAV: { key: "groupCommand" | "groupClients" | "groupOps" | "groupResources" | "groupSystem"; items: NavItem[] }[] = [
  { key: "groupCommand", items: [
    { key: "overview", href: "/overview" },
    { key: "tree", href: "/tree" },
    { key: "me", href: "/me" },
  ] },
  { key: "groupClients", items: [
    { key: "clients", href: "/clients" },
    { key: "prospects", href: "/prospects" },
  ] },
  { key: "groupOps", items: [
    { key: "tasks", href: "/tasks" },
    { key: "systems", href: "/systems" },
    { key: "risks", href: "/risks" },
    { key: "assessments", href: "/assessments" },
  ] },
  { key: "groupResources", items: [
    { key: "time", href: "/time" },
    { key: "capacity", href: "/capacity" },
    { key: "opportunities", href: "/opportunities", perm: "finance.read" },
    { key: "reports", href: "/reports" },
  ] },
  { key: "groupSystem", items: [
    { key: "alerts", href: "/alerts" },
    { key: "users", href: "/users", perm: "user.manage" },
    { key: "settings", href: "/settings" },
  ] },
];
