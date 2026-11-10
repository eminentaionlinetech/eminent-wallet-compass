import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

import type { AppMode } from "./nav";

export const CURRENCIES = [
  { code: "USD", name: "US Dollar" },
  { code: "GBP", name: "British Pound" },
  { code: "NGN", name: "Nigerian Naira" },
  { code: "KES", name: "Kenyan Shilling" },
  { code: "GHS", name: "Ghanaian Cedi" },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];

export type Balance = {
  currency: CurrencyCode;
  available_minor: number;
  pending_minor: number;
  total_received_minor: number;
  total_sent_minor: number;
};

export function isCurrencyCode(value: string): value is CurrencyCode {
  return CURRENCIES.some((c) => c.code === value);
}

/** Amounts are stored in minor units (cents, pence, kobo…); every supported currency uses 2 decimals. */
export function formatMoney(minor: number, currency: CurrencyCode): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

/** A currency with no stored balance row is simply empty. */
export function balanceFor(rows: Balance[] | undefined, currency: CurrencyCode): Balance {
  return (
    rows?.find((r) => r.currency === currency) ?? {
      currency,
      available_minor: 0,
      pending_minor: 0,
      total_received_minor: 0,
      total_sent_minor: 0,
    }
  );
}

/** Test and Live balances are kept apart so simulated funds never mix with real ones. */
export const balancesQueryOptions = (userId: string, mode: AppMode) =>
  queryOptions({
    queryKey: ["wallet-balances", userId, mode],
    queryFn: async (): Promise<Balance[]> => {
      const { data, error } = await supabase
        .from("wallet_balances")
        .select("currency, available_minor, pending_minor, total_received_minor, total_sent_minor")
        .eq("user_id", userId)
        .eq("environment", mode);
      if (error) throw error;
      return data.filter((r): r is Balance => isCurrencyCode(r.currency));
    },
  });
