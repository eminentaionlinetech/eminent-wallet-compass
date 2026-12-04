import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

import { useAuth } from "./auth";
import { isWalletCurrency, WALLET_CURRENCIES, type WalletCurrency } from "./fx";
import { syncCurrencyAccounts } from "./fx.functions";
import { isUnlocked } from "./kyc";
import { useKyc } from "./kyc-queries";
import { useAccountProvisioning } from "./provisioning-queries";
import type { AppMode } from "./nav";

export type CurrencyAccount = {
  currency: WalletCurrency;
  accountNumber: string;
  accountName: string;
  bankName: string;
  routingLabel: string | null;
  routingCode: string | null;
};

export const currencyAccountsQueryOptions = (userId: string, environment: AppMode) =>
  queryOptions({
    queryKey: ["currency-accounts", userId, environment],
    queryFn: async (): Promise<CurrencyAccount[]> => {
      const { data, error } = await supabase
        .from("currency_accounts")
        .select("currency, account_number, account_name, bank_name, routing_label, routing_code")
        .eq("user_id", userId)
        .eq("environment", environment);
      if (error) throw error;
      return data
        .filter((r) => isWalletCurrency(r.currency))
        .map((r) => ({
          currency: r.currency as WalletCurrency,
          accountNumber: r.account_number,
          accountName: r.account_name,
          bankName: r.bank_name,
          routingLabel: r.routing_label,
          routingCode: r.routing_code,
        }));
    },
  });

/** Reads the caller's per-currency details and, for Tier 2 Test users missing some, asks the server to create them. */
export function useCurrencyAccounts() {
  const { user } = useAuth();
  const { tier, mode, isPending: kycPending } = useKyc();
  const qc = useQueryClient();
  const { account: baseAccount, job, running } = useAccountProvisioning();
  const [syncError, setSyncError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const sync = useServerFn(syncCurrencyAccounts);
  const asked = useRef<string | null>(null);
  const unlocked = isUnlocked("currency_accounts", tier);
  const query = useQuery({ ...currencyAccountsQueryOptions(user?.id ?? "", mode), enabled: !!user && unlocked });
  const ready = !!baseAccount && job?.status === "completed";
  const missing = unlocked && ready && mode === "test" && query.isSuccess && query.data.length < WALLET_CURRENCIES.length;

  useEffect(() => {
    const key = `${user?.id}-${mode}-${tier}-${attempt}`;
    if (!missing || asked.current === key) return;
    asked.current = key;
    void sync({ data: { environment: mode } }).then(async (res) => {
      if (res.outcome !== "ok") setSyncError(true);
      await qc.invalidateQueries({ queryKey: ["currency-accounts", user?.id, mode] });
    }).catch(() => setSyncError(true));
  }, [missing, mode, tier, user?.id, sync, qc, attempt]);

  return {
    accounts: query.data ?? [],
    unlocked,
    mode,
    tier,
    isPending: kycPending || (unlocked && mode === "test" && (query.isPending || (missing && !syncError))),
    running,
    ready,
    emailStatus: job?.emailStatus ?? "not_configured",
    isError: query.isError || syncError,
    refresh: () => {
      asked.current = null;
      setSyncError(false);
      setAttempt((value) => value + 1);
      void qc.invalidateQueries({ queryKey: ["currency-accounts", user?.id, mode] });
    },
  };
}

/** Balances and history refresh after money moves in Test mode. */
export function invalidateMoney(qc: ReturnType<typeof useQueryClient>, userId: string | undefined, mode: AppMode) {
  void qc.invalidateQueries({ queryKey: ["wallet-balances", userId, mode] });
  void qc.invalidateQueries({ queryKey: ["wallet-transactions", userId, mode] });
}
