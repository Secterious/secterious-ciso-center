import type { Role } from "@/db/schema";

/**
 * Permission model. Roles map to permission sets; client visibility is a separate axis:
 * roles with "client.all" see every client, everyone else only clients they are a member of.
 * Financial figures (contract values, prices, pipeline) need "finance.read".
 */
export const PERMISSIONS = [
  "client.all", // see every client (otherwise: assigned clients only)
  "client.write", // create/edit clients, members, domains
  "task.write", // create/edit any task on visible clients
  "task.write_own", // update status of tasks assigned to me, comment
  "posture.write", // protection systems, risks, compliance, assessments
  "time.write_own", // report my own hours
  "time.approve", // approve/reject hours
  "time.read_all", // see everyone's hours
  "finance.read", // contract values, prices, pipeline amounts
  "opportunity.write",
  "report.export",
  "user.manage", // employees, roles, permissions
  "settings.manage",
  "audit.read",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLES: Role[] = ["admin", "ciso_head", "vciso", "analyst", "finance", "viewer"];

const ALL = new Set<Permission>(PERMISSIONS);

export const ROLE_PERMISSIONS: Record<Role, Set<Permission>> = {
  admin: ALL,
  ciso_head: new Set<Permission>([
    "client.all", "client.write", "task.write", "task.write_own", "posture.write", "time.write_own", "time.approve", "time.read_all",
    "finance.read", "opportunity.write", "report.export", "audit.read", "user.manage",
  ]),
  vciso: new Set<Permission>(["task.write", "task.write_own", "posture.write", "time.write_own", "report.export"]),
  analyst: new Set<Permission>(["task.write_own", "time.write_own"]),
  finance: new Set<Permission>(["client.all", "time.read_all", "time.approve", "finance.read", "opportunity.write", "report.export"]),
  viewer: new Set<Permission>(["client.all"]),
};

export function permissionsFor(role: Role): Set<Permission> {
  return ROLE_PERMISSIONS[role] ?? new Set();
}

export class ForbiddenError extends Error {
  constructor(public permission: string) {
    super(`Forbidden: ${permission}`);
    this.name = "ForbiddenError";
  }
}
