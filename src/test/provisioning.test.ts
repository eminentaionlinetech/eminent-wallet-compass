import { describe, expect, it } from "vitest";

import { LIVE_PROVIDER_REQUIRED_MESSAGE, VERIFICATION_FAILURE_MESSAGES, verificationStage } from "@/lib/kyc";
import {
  ACCOUNT_EMAIL_DELIVERY_ENABLED,
  emailConfirmation,
  formatCountdown,
  PROVISIONING_PROMISE_MINUTES,
  provisioningHeadline,
  secondsUntil,
  TEST_PROVISIONING_SECONDS,
} from "@/lib/provisioning";

describe("verification stages", () => {
  it("waits for a selfie after the ID, then moves to Verifying Identity", () => {
    expect(verificationStage(null)).toBe("not_started");
    expect(verificationStage({ idStatus: "pending", livenessStatus: "not_started" })).toBe("awaiting_selfie");
    expect(verificationStage({ idStatus: "pending", livenessStatus: "captured" })).toBe("verifying");
  });

  it("blocks Live approval when no provider is connected", () => {
    expect(verificationStage({ idStatus: "provider_required", livenessStatus: "provider_required" })).toBe("provider_required");
    expect(LIVE_PROVIDER_REQUIRED_MESSAGE).toBe(
      "Live KYC & Banking Provider connection required to verify government IDs and issue account numbers.",
    );
  });

  it("only a verified ID counts as verified; failed ID or face match counts as failed", () => {
    expect(verificationStage({ idStatus: "verified", livenessStatus: "passed" })).toBe("verified");
    expect(verificationStage({ idStatus: "failed", livenessStatus: "captured" })).toBe("failed");
    expect(verificationStage({ idStatus: "failed", livenessStatus: "failed" })).toBe("failed");
  });

  it("uses the exact rejection messages", () => {
    expect(VERIFICATION_FAILURE_MESSAGES.invalid_id).toBe(
      "Verification Failed: The BVN or NIN provided could not be verified against official records.",
    );
    expect(VERIFICATION_FAILURE_MESSAGES.mismatch).toBe(
      "Verification Failed: Your details or live selfie do not match your registered ID records.",
    );
  });
});

describe("account provisioning", () => {
  it("promises 2 minutes and the Test sandbox finishes inside that", () => {
    expect(PROVISIONING_PROMISE_MINUTES).toBe(2);
    expect(TEST_PROVISIONING_SECONDS).toBeLessThanOrEqual(120);
  });

  it("names the email address only when the email will actually be sent", () => {
    expect(provisioningHeadline("ada@example.com", "pending")).toBe(
      "Identity Verified! Your dedicated account number is being created and will be sent to ada@example.com within 2 minutes.",
    );
    expect(provisioningHeadline("ada@example.com", "not_configured")).not.toContain("ada@example.com");
  });

  it("says details were emailed only after a confirmed send", () => {
    expect(emailConfirmation("sent").text).toBe("Account details sent to your email.");
    for (const s of ["pending", "failed", "not_configured"] as const) {
      expect(emailConfirmation(s).text).not.toBe("Account details sent to your email.");
    }
    expect(ACCOUNT_EMAIL_DELIVERY_ENABLED).toBe(false);
  });

  it("counts down to the ready time", () => {
    const now = Date.parse("2026-11-14T00:00:00Z");
    expect(secondsUntil("2026-11-14T00:01:05Z", now)).toBe(65);
    expect(secondsUntil("2026-11-13T23:59:00Z", now)).toBe(0);
    expect(formatCountdown(65)).toBe("1:05");
  });
});
