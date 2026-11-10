import { describe, expect, it } from "vitest";

import { balanceFor, CURRENCIES, formatMoney } from "@/lib/wallet";

describe("wallet balances", () => {
  it("supports exactly USD, GBP, NGN, KES and GHS", () => {
    expect(CURRENCIES.map((c) => c.code)).toEqual(["USD", "GBP", "NGN", "KES", "GHS"]);
  });

  it("treats a currency with no stored balance as zero", () => {
    expect(balanceFor([], "NGN")).toEqual({
      currency: "NGN",
      available_minor: 0,
      pending_minor: 0,
      total_received_minor: 0,
      total_sent_minor: 0,
    });
  });

  it("formats minor units with two decimals", () => {
    expect(formatMoney(123450, "USD")).toBe("$1,234.50");
    expect(formatMoney(5000000, "NGN")).toBe("₦50,000.00");
  });
});
