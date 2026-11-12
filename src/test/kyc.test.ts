import { describe, expect, it } from "vitest";

import { idFormatError, isUnlocked, maskId, requiredIdFields, tierOf } from "@/lib/kyc";
import { isWeakPin, pinFormatError } from "@/lib/security";

describe("KYC rules", () => {
  it("locks Send, Withdraw and account numbers at Tier 0 and unlocks them at Tier 1", () => {
    for (const f of ["send", "withdraw", "account_number"] as const) {
      expect(isUnlocked(f, 0)).toBe(false);
      expect(isUnlocked(f, 1)).toBe(true);
    }
  });

  it("computes tiers: ID verified = Tier 1, plus liveness passed = Tier 2", () => {
    expect(tierOf("pending", "passed")).toBe(0);
    expect(tierOf("verified", "not_started")).toBe(1);
    expect(tierOf("verified", "passed")).toBe(2);
  });

  it("requires BVN and NIN for Nigeria, Ghana Card for Ghana, National ID for Kenya, passport otherwise", () => {
    expect(requiredIdFields("NG").map((f) => f.type)).toEqual(["bvn", "nin"]);
    expect(requiredIdFields("GH").map((f) => f.type)).toEqual(["ghana_card"]);
    expect(requiredIdFields("KE").map((f) => f.type)).toEqual(["national_id"]);
    expect(requiredIdFields("US").map((f) => f.type)).toEqual(["passport"]);
    expect(requiredIdFields("GB", "drivers_license").map((f) => f.type)).toEqual(["drivers_license"]);
  });

  it("accepts only exactly 11 numeric digits for BVN and NIN", () => {
    expect(idFormatError("bvn", "12345678901")).toBeNull();
    expect(idFormatError("bvn", "1234567890")).not.toBeNull();
    expect(idFormatError("nin", "123456789012")).not.toBeNull();
    expect(idFormatError("nin", "1234567890A")).not.toBeNull();
  });

  it("masks all but the last 4 digits", () => {
    expect(maskId("12345674321")).toBe("*******4321");
  });
});

describe("transaction PIN rules", () => {
  it("needs exactly 4 digits and rejects easy PINs", () => {
    expect(pinFormatError("123")).not.toBeNull();
    expect(isWeakPin("1111")).toBe(true);
    expect(isWeakPin("1234")).toBe(true);
    expect(isWeakPin("4321")).toBe(true);
    expect(pinFormatError("2580")).toBeNull();
  });
});
