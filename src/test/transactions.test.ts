import { describe, expect, it } from "vitest";

import { summariseAudit } from "@/lib/admin";
import { describeTransaction, matchesFilter, matchesSearch, walletImpact, type TransactionRow } from "@/lib/transactions";

const base: TransactionRow = {
  id: "00000000-0000-0000-0000-000000000001",
  reference: "EW-261111-ABCD1234",
  user_id: "u1",
  environment: "test",
  type: "send",
  status: "processing",
  currency: "USD",
  amount_minor: 10000,
  fee_minor: 100,
  total_minor: 10100,
  dest_currency: "NGN",
  fx_rate: 1550,
  dest_amount_minor: 15500000,
  method: "bank",
  counterparty: { type: "bank", name: "Ada Obi", bankName: "GTBank", accountNumber: "0123456789" },
  note: null,
  provider_status: "accepted",
  provider_reference: null,
  idempotency_key: "k",
  created_at: "2026-11-11T08:00:00Z",
  updated_at: "2026-11-11T08:00:00Z",
};

describe("transaction history filters", () => {
  it("Sent shows only transfers out", () => {
    expect(matchesFilter(base, "sent")).toBe(true);
    expect(matchesFilter({ ...base, type: "deposit" }, "sent")).toBe(false);
  });

  it("Deposits and Withdrawals match their own type only", () => {
    expect(matchesFilter({ ...base, type: "deposit" }, "deposits")).toBe(true);
    expect(matchesFilter({ ...base, type: "withdrawal" }, "deposits")).toBe(false);
    expect(matchesFilter({ ...base, type: "withdrawal" }, "withdrawals")).toBe(true);
  });

  it("Failed shows failed transactions of any type", () => {
    expect(matchesFilter({ ...base, type: "deposit", status: "failed" }, "failed")).toBe(true);
    expect(matchesFilter(base, "failed")).toBe(false);
  });

  it("finds a transaction by its receipt reference or recipient name", () => {
    expect(matchesSearch(base, "abcd1234")).toBe(true);
    expect(matchesSearch(base, "ada")).toBe(true);
    expect(matchesSearch(base, "nobody")).toBe(false);
  });
});

describe("simulated money history", () => {
  it("keeps a completed incoming deposit as a credit and searchable by sender", () => {
    const deposit: TransactionRow = { ...base, type: "deposit", status: "completed", dest_currency: "USD", dest_amount_minor: 10000, fee_minor: 0, total_minor: 10000, counterparty: { simulated: true, name: "Sandbox payer" } };
    expect(walletImpact(deposit)).toEqual({ sign: "+", minor: 10000 });
    expect(matchesSearch(deposit, "sandbox payer")).toBe(true);
    expect(matchesFilter(deposit, "deposits")).toBe(true);
  });
  it("records a swap as a source debit with both currencies searchable", () => {
    const swap: TransactionRow = { ...base, type: "conversion", method: "fx_swap", status: "completed", total_minor: 10000, counterparty: { type: "conversion" } };
    expect(walletImpact(swap)).toEqual({ sign: "−", minor: 10000 });
    expect(describeTransaction(swap).title).toBe("Converted USD → NGN");
    expect(matchesSearch(swap, "ngn")).toBe(true);
    expect(matchesFilter(swap, "sent")).toBe(false);
  });
});

describe("audit metrics", () => {
  it("counts events in the last 24 hours and 7 days separately", () => {
    const now = Date.parse("2026-11-11T12:00:00Z");
    const rows = [
      { action: "transaction.created", created_at: "2026-11-11T10:00:00Z" },
      { action: "transaction.created", created_at: "2026-11-08T10:00:00Z" },
    ];
    const m = summariseAudit(rows, { "transaction.created": 5 }, now).find((r) => r.action === "transaction.created");
    expect(m).toMatchObject({ last24h: 1, last7d: 2, allTime: 5 });
  });
});
