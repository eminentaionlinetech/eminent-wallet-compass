import { describe, expect, it } from "vitest";

import { mapAuthError } from "@/lib/auth-errors";
import { registerSchema } from "@/lib/validation";

describe("sign-in error states", () => {
  it("shows Incorrect details for wrong credentials", () => {
    expect(mapAuthError({ code: "invalid_credentials" }).title).toBe("Incorrect details");
  });
  it("shows Account locked for banned accounts", () => {
    expect(mapAuthError({ code: "user_banned" }).title).toBe("Account locked");
  });
  it("identifies an invalid deployment account-service key", () => {
    expect(mapAuthError({ status: 401, code: "unknown", message: "Invalid API key" })).toEqual({
      kind: "configuration",
      title: "Account service connection needs updating",
      message: "This version of the app has an invalid account connection. The app owner needs to update its settings and redeploy.",
    });
  });
});

describe("registration", () => {
  const base = { accountType: "student", email: "a@b.co", phone: "", password: "abc12345", confirmPassword: "abc12345", acceptTerms: true };
  it("explains rejected email domains instead of showing a generic failure", () => {
    expect(mapAuthError({ status: 400, code: "unknown", message: "This email address is not allowed. Placeholder, reserved, or mistyped domains cannot receive email." })).toEqual({
      kind: "email_not_allowed",
      title: "Use a different email address",
      message: "This email domain can't receive account emails. Check for a typo or use another email address.",
    });
  });
  it("accepts all five account types", () => {
    for (const t of ["personal", "student", "salary_earner", "business", "company"]) {
      expect(registerSchema.safeParse({ ...base, accountType: t }).success).toBe(true);
    }
  });
  it("rejects mismatched passwords", () => {
    expect(registerSchema.safeParse({ ...base, confirmPassword: "zzz12345" }).success).toBe(false);
  });
});
