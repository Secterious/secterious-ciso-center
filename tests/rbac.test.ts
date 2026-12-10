import { describe, expect, it } from "vitest";
import { PERMISSIONS, ROLES, permissionsFor } from "@/lib/rbac";

describe("role permissions", () => {
  it("admin has every permission", () => {
    for (const p of PERMISSIONS) expect(permissionsFor("admin").has(p)).toBe(true);
  });
  it("only admin can change system settings", () => {
    for (const r of ROLES) expect(permissionsFor(r).has("settings.manage")).toBe(r === "admin");
  });
  it("analysts are limited to their own work and assigned clients", () => {
    const a = permissionsFor("analyst");
    expect([...a].sort()).toEqual(["task.write_own", "time.write_own"]);
  });
  it("finance data is hidden from delivery roles", () => {
    for (const r of ["vciso", "analyst", "viewer"] as const) expect(permissionsFor(r).has("finance.read")).toBe(false);
  });
  it("viewer is read-only", () => {
    expect([...permissionsFor("viewer")]).toEqual(["client.all"]);
  });
  it("every role only holds known permissions", () => {
    for (const r of ROLES) for (const p of permissionsFor(r)) expect(PERMISSIONS).toContain(p);
  });
});
