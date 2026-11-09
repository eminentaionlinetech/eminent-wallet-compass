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
});

describe("registration", () => {
  const base = { accountType: "student", email: "a@b.co", phone: "", password: "abc12345", confirmPassword: "abc12345", acceptTerms: true };
  it("accepts all five account types", () => {
    for (const t of ["personal", "student", "salary_earner", "business", "company"]) {
      expect(registerSchema.safeParse({ ...base, accountType: t }).success).toBe(true);
    }
  });
  it("rejects mismatched passwords", () => {
    expect(registerSchema.safeParse({ ...base, confirmPassword: "zzz12345" }).success).toBe(false);
  });
});
