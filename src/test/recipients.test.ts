import { describe, expect, it } from "vitest";

import { submitTransactionSchema } from "@/lib/payments";
import { normalizeHandle, normalizeUsername, normalizeWalletId, phoneLookupKey, usernameInputSchema } from "@/lib/recipients";

describe("wallet transfer recipient rules", () => {
  it("accepts Wallet IDs in the EW + 8 digits format, ignoring case and spaces", () => {
    expect(normalizeWalletId("ew 1234-5678")).toBe("EW12345678");
    expect(normalizeWalletId("EW1234567")).toBeNull();
  });

  it("matches local and international forms of the same phone number", () => {
    expect(phoneLookupKey("+234 801 234 5678")).toBe("8012345678");
    expect(phoneLookupKey("08012345678")).toBe("8012345678");
    expect(phoneLookupKey("12ab")).toBeNull();
  });

  it("allows @usernames of 3–20 lowercase letters, numbers or underscores", () => {
    expect(normalizeUsername("@Ada_Obi")).toBe("ada_obi");
    expect(normalizeUsername("@ab")).toBeNull();
    expect(usernameInputSchema.safeParse("has space").success).toBe(false);
  });

  it("rejects an empty handle with a message", () => {
    expect(normalizeHandle("phone", "").ok).toBe(false);
  });

  it("only accepts a wallet transfer to a looked-up Wallet ID, never a browser-sent name", () => {
    const base = { kind: "send", currency: "USD", destCurrency: "USD", amountMinor: 1000 } as const;
    expect(submitTransactionSchema.safeParse({ ...base, recipient: { type: "wallet", walletId: "EW12345678" } }).success).toBe(true);
    const parsed = submitTransactionSchema.parse({ ...base, recipient: { type: "wallet", walletId: "EW12345678", name: "Fake Name" } });
    expect(parsed.kind === "send" && "name" in parsed.recipient).toBe(false);
    expect(submitTransactionSchema.safeParse({ ...base, recipient: { type: "wallet", email: "a@b.co" } }).success).toBe(false);
  });
});
