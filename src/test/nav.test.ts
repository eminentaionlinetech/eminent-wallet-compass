import { describe, expect, it } from "vitest";

import { getNavItems, isNavActive } from "@/lib/nav";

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

  it("only marks Dashboard active on the home page", () => {
    expect(isNavActive("/", "/transactions")).toBe(false);
    expect(isNavActive("/", "/")).toBe(true);
  });
});
