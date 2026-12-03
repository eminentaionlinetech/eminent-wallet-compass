import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

import type { AppMode } from "./nav";
import { FEES_BPS, METHOD_LABELS, maskAccount, STATUS_LABELS } from "./payments";
import { formatMoney, isCurrencyCode, type CurrencyCode } from "./wallet";

export type TransactionRow = Database["public"]["Tables"]["wallet_transactions"]["Row"];

export const TX_FILTERS = [
  { id: "all", label: "All" },
  { id: "sent", label: "Sent" },
  { id: "received", label: "Received" },
  { id: "deposits", label: "Deposits" },
  { id: "withdrawals", label: "Withdrawals" },
  { id: "failed", label: "Failed" },
] as const;

export type TxFilter = (typeof TX_FILTERS)[number]["id"];

export function isTxFilter(value: unknown): value is TxFilter {
  return TX_FILTERS.some((f) => f.id === value);
}

type FilterableTx = Pick<TransactionRow, "type" | "status">;

/**
 * Sent = transfers out, Deposits = money added, Withdrawals = cash-outs to a bank, Failed = any
 * transaction that failed. Received is for transfers other people send to you; the wallet doesn't
 * record incoming transfers yet, so nothing matches it today.
 */
export function matchesFilter(tx: FilterableTx, filter: TxFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "sent":
      return tx.type === "send";
    case "received":
      return false;
    case "deposits":
      return tx.type === "deposit";
    case "withdrawals":
      return tx.type === "withdrawal";
    case "failed":
      return tx.status === "failed";
  }
}

type Counterparty = {
  type?: string;
  name?: string;
  email?: string;
  walletId?: string;
  username?: string;
  bankName?: string;
  accountNumber?: string;
  method?: string;
  simulated?: boolean;
};

export function counterpartyOf(tx: Pick<TransactionRow, "counterparty">): Counterparty {
  const c = tx.counterparty;
  return c && typeof c === "object" && !Array.isArray(c) ? (c as Counterparty) : {};
}

/** "@adaobi · EW12345678" for wallet recipients; older transfers stored an email instead. */
export function walletHandle(c: Counterparty): string {
  const id = c.walletId ?? c.email;
  return [c.username ? `@${c.username}` : null, id].filter(Boolean).join(" · ") || "Eminent Wallet user";
}

export function methodLabel(method: string): string {
  if (method === "fx_swap") return "FX swap";
  return METHOD_LABELS[method as keyof typeof METHOD_LABELS] ?? method;
}

/** Human title + subtitle for a transaction, e.g. "To Ada Obi" / "Bank account · GTBank •••• 1234". */
export function describeTransaction(tx: Pick<TransactionRow, "type" | "method" | "counterparty" | "currency" | "dest_currency">) {
  const c = counterpartyOf(tx);
  if (tx.type === "deposit") {
    if (c.simulated) return { title: "Incoming deposit", subtitle: `Simulated bank transfer${c.name ? ` · from ${c.name}` : ""}` };
    return { title: "Wallet deposit", subtitle: methodLabel(c.method ?? tx.method) };
  }
  if (tx.type === "conversion") {
    return { title: `Converted ${tx.currency} → ${tx.dest_currency}`, subtitle: "FX swap" };
  }
  const bank = c.bankName ? `${c.bankName}${c.accountNumber ? ` ${maskAccount(c.accountNumber)}` : ""}` : "";
  if (tx.type === "withdrawal") {
    return { title: "Withdrawal to bank", subtitle: [c.name, bank].filter(Boolean).join(" · ") };
  }
  return {
    title: `To ${c.name ?? "recipient"}`,
    subtitle: c.type === "wallet" ? walletHandle(c) : bank || methodLabel(tx.method),
  };
}

/** Case-insensitive search over reference, people, banks, notes, amounts, currency and status. */
export function matchesSearch(tx: TransactionRow, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const c = counterpartyOf(tx);
  const { title, subtitle } = describeTransaction(tx);
  const currency = isCurrencyCode(tx.currency) ? tx.currency : "USD";
  const haystack = [
    tx.reference,
    tx.provider_reference,
    title,
    subtitle,
    c.name,
    c.email,
    c.walletId,
    c.username,
    c.bankName,
    tx.note,
    tx.currency,
    tx.dest_currency,
    STATUS_LABELS[tx.status],
    methodLabel(tx.method),
    (tx.amount_minor / 100).toFixed(2),
    formatMoney(tx.amount_minor, currency),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

/** Money leaving (−) or entering (+) the wallet for this transaction, in the wallet currency. */
export function walletImpact(tx: Pick<TransactionRow, "type" | "total_minor" | "dest_amount_minor">) {
  return tx.type === "deposit"
    ? { sign: "+" as const, minor: tx.dest_amount_minor }
    : { sign: "−" as const, minor: tx.total_minor };
}

export function feeDescription(tx: Pick<TransactionRow, "type" | "method" | "fee_minor">): string {
  const pct = (bps: number | undefined) => (bps === undefined ? undefined : `${bps / 100}%`);
  let rate: string | undefined;
  if (tx.type === "send") rate = pct(FEES_BPS.send[tx.method as keyof typeof FEES_BPS.send]);
  else if (tx.type === "withdrawal") rate = pct(FEES_BPS.withdrawal.bank);
  else if (tx.type === "conversion") rate = undefined;
  else rate = pct(FEES_BPS.deposit[tx.method as keyof typeof FEES_BPS.deposit]);
  if (tx.fee_minor === 0) return "No fee";
  return rate ? `${rate} of the amount` : "Service fee";
}

export function walletCurrency(code: string): CurrencyCode {
  return isCurrencyCode(code) ? code : "USD";
}

/** Test and Live histories are kept apart, like balances. */
export const transactionsQueryOptions = (userId: string, mode: AppMode) =>
  queryOptions({
    queryKey: ["wallet-transactions", userId, mode],
    queryFn: async (): Promise<TransactionRow[]> => {
      const { data, error } = await supabase
        .from("wallet_transactions")
        .select("*")
        .eq("user_id", userId)
        .eq("environment", mode)
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return data;
    },
  });

/** "Today", "Yesterday" or a date like "Mon, 9 Nov 2026". */
export function dayLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(now) - startOf(d)) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export function groupByDay<T extends { created_at: string }>(rows: T[]): { label: string; items: T[] }[] {
  const groups: { label: string; items: T[] }[] = [];
  for (const row of rows) {
    const label = dayLabel(row.created_at);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(row);
    else groups.push({ label, items: [row] });
  }
  return groups;
}
