import { describe, expect, it } from "vitest";

import { initialStatus, parseAmount, quote } from "@/lib/payments";

describe("payment rules", () => {
  it("never starts a Live transaction beyond Draft (provider not connected)", () => {
    expect(initialStatus("live")).toEqual({ status: "draft", providerStatus: "not_connected" });
  });

  it("starts Test transactions as Processing, never Completed", () => {
    expect(initialStatus("test").status).toBe("processing");
  });

  it("deducts amount plus fee for a bank send and converts at the shown rate", () => {
    const q = quote({ kind: "send", method: "bank", amountMinor: 10000, currency: "USD", destCurrency: "NGN" });
    expect(q.feeMinor).toBe(100);
    expect(q.totalMinor).toBe(10100);
    expect(q.fxRate).toBe(1550);
    expect(q.destAmountMinor).toBe(15500000);
  });

  it("rejects amounts with more than two decimals", () => {
    expect(parseAmount("10.555")).toBeNull();
    expect(parseAmount("1,234.5")).toBe(123450);
  });
});
