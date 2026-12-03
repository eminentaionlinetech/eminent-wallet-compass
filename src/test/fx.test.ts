import { isUnlocked } from "@/lib/kyc";
import { describe, expect, it } from "vitest";

import { swapQuote, swapSchema, testDepositSchema, WALLET_CURRENCIES } from "@/lib/fx";

describe("FX swap", () => {
  it("offers exactly the USD, NGN, GBP and GHS wallets", () => {
    expect([...WALLET_CURRENCIES].sort()).toEqual(["GBP", "GHS", "NGN", "USD"]);
  });
  it("converts 100 USD to 155,000 NGN at the reference rate", () => {
    const q = swapQuote("USD", "NGN", 10_000);
    expect(q.destAmountMinor).toBe(15_500_000);
    expect(q.totalMinor).toBe(10_000);
  });
  it("converts 1,550 NGN back to 1 USD", () => {
    expect(swapQuote("NGN", "USD", 155_000).destAmountMinor).toBe(100);
  });
  it("rejects swapping a wallet into itself", () => {
    const r = swapSchema.safeParse({ from: "USD", to: "USD", amountMinor: 100, environment: "test", idempotencyKey: crypto.randomUUID() });
    expect(r.success).toBe(false);
  });
  it("requires Tier 2 for currency accounts and swaps", () => {
    for (const feature of ["currency_accounts", "fx_swap"] as const) {
      expect(isUnlocked(feature, 0)).toBe(false);
      expect(isUnlocked(feature, 1)).toBe(false);
      expect(isUnlocked(feature, 2)).toBe(true);
    }
  });
  it("converts GBP to GHS and GHS to USD with penny rounding", () => {
    expect(swapQuote("GBP", "GHS", 790).destAmountMinor).toBe(15500);
    expect(swapQuote("GHS", "USD", 15500).destAmountMinor).toBe(1000);
    expect(swapQuote("USD", "GBP", 101).destAmountMinor).toBe(80);
  });
  it("rejects invalid deposits and unsupported currencies", () => {
    for (const data of [{ currency: "KES", amountMinor: 100 }, { currency: "USD", amountMinor: 0 }, { currency: "GHS", amountMinor: 10.5 }]) {
      expect(testDepositSchema.safeParse({ ...data, idempotencyKey: crypto.randomUUID() }).success).toBe(false);
    }
  });
});
