import { afterEach, describe, expect, it, vi } from "vitest";
import { isAdminNetworkAllowed } from "../../lib/admin-network";
import { can, permissions, type Role } from "../../lib/admin-operations";

afterEach(() => vi.unstubAllEnvs());

describe("Admin network policy", () => {
  it.each([
    ["192.0.2.10,2001:db8:1::/48", "192.0.2.10", true],
    ["192.0.2.0/24,2001:db8:1::/48", "192.0.2.90", true],
    ["192.0.2.0/24,2001:db8:1::/48", "2001:db8:1::23", true],
    ["192.0.2.0/24,2001:db8:1::/48", "2001:db8:2::23", false],
    ["192.0.2.10,192.0.2.0/33", "192.0.2.10", false],
    ["192.0.2.10,2001:db8:1::/129", "192.0.2.10", false],
    ["192.0.2.10", "unknown", false],
    ["", "192.0.2.10", false],
  ])("evaluates Production allowlist %s for %s", (allowlist, address, allowed) => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ADMIN_ALLOWED_IPS", allowlist);
    expect(isAdminNetworkAllowed(new Headers({ "x-real-ip": address }))).toBe(allowed);
  });

  it("requires a verified address header when an allowlist is configured", () => {
    vi.stubEnv("ADMIN_ALLOWED_IPS", "192.0.2.10");
    expect(isAdminNetworkAllowed(new Headers())).toBe(false);
  });
});

const modulesByRole = {
  administrator: Object.keys(permissions).filter(key=>key!=="staff" && key!=="audit"),
  super: Object.keys(permissions),
  operations: ["events", "sites", "schools", "attendance", "tests", "contests", "content", "reports"],
  coordinator: ["events", "sites", "attendance", "tests", "reports"],
  checkin: ["attendance"],
  school: ["attendance", "tests", "reports"],
  mentor: ["attendance", "tests"],
  judge: ["contests"],
  editor: ["content"],
  approver: ["content"],
  auditor: ["reports"],
} satisfies Record<Role, string[]>;

describe("module access", () => {
  const modules = Object.keys(permissions) as (keyof typeof permissions)[];
  const roles = Object.keys(modulesByRole) as Role[];
  it.each(roles)("matches the module policy for %s", role => {
    const viewer = { id: role, name: role, role, scope: role==="school"?"school-a":null };
    expect(modules.filter(module => can(viewer, module)).sort()).toEqual([...modulesByRole[role]].sort());
  });
});
