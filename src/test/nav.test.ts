import { describe, expect, it } from "vitest";

import { getNavItems, isNavActive, parseRole } from "@/lib/nav";

describe("navigation", () => {
  it("hides Admin from normal users", () => {
    expect(getNavItems("user").map((i) => i.label)).toEqual([
      "Dashboard",
      "Transactions",
      "Analytics",
      "Profile",
    ]);
  });

  it("shows Admin to admins", () => {
    expect(getNavItems("admin").map((i) => i.label)).toContain("Admin");
  });

  it("treats unknown stored roles as normal users", () => {
    expect(parseRole("superuser")).toBe("user");
    expect(parseRole(null)).toBe("user");
  });

  it("only marks Dashboard active on the home page", () => {
    expect(isNavActive("/", "/transactions")).toBe(false);
    expect(isNavActive("/", "/")).toBe(true);
  });
});
