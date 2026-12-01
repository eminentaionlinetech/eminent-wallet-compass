import { describe, expect, it } from "vitest";

import { swapQuote, swapSchema, WALLET_CURRENCIES } from "@/lib/fx";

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
});
