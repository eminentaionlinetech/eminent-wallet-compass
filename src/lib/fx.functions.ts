import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { swapQuote, swapSchema, testDepositSchema, type DepositResult, type SwapResult } from "./fx";
import { isUnlocked } from "./kyc";
import { fetchTier } from "./kyc.server";

/** Creates the caller's Test USD/NGN/GBP/GHS account details once they are Tier 2. Live: none until a provider exists. */
export const syncCurrencyAccounts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ environment: z.enum(["test", "live"]) }).parse(input))
  .handler(async ({ data, context }): Promise<{ outcome: "ok" | "kyc_required" | "provider_required" | "error" }> => {
    const tier = await fetchTier(context.supabase, context.userId, data.environment);
    if (!isUnlocked("currency_accounts", tier)) return { outcome: "kyc_required" };
    if (data.environment === "live") return { outcome: "provider_required" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("ensure_test_currency_accounts", { _user_id: context.userId });
    if (error) {
      console.error("ensure_test_currency_accounts failed", error.code);
      return { outcome: "error" };
    }
    return { outcome: "ok" };
  });

/** Test mode only: a simulated incoming bank transfer into one of the caller's Test currency accounts. */
export const simulateTestDeposit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => testDepositSchema.extend({ environment: z.enum(["test", "live"]) }).parse(input))
  .handler(async ({ data, context }): Promise<DepositResult> => {
    if (data.environment !== "test") return { outcome: "live_blocked" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.rpc("simulate_test_deposit", {
      _user_id: context.userId,
      _currency: data.currency,
      _amount_minor: data.amountMinor,
      _payer: data.payer ?? "",
      _idempotency_key: data.idempotencyKey,
    });
    if (error || !row) {
      if (error?.message.includes("no_account")) return { outcome: "no_account" };
      console.error("simulate_test_deposit failed", error?.code);
      return { outcome: "error" };
    }
    return { outcome: "completed", reference: (row as { reference: string }).reference };
  });

/** Swaps funds between two of the caller's wallets. Rates are recomputed here. Live needs an FX provider. */
export const convertFunds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => swapSchema.parse(input))
  .handler(async ({ data, context }): Promise<SwapResult> => {
    const tier = await fetchTier(context.supabase, context.userId, data.environment);
    if (!isUnlocked("fx_swap", tier)) return { outcome: "kyc_required" };
    if (data.environment === "live") return { outcome: "provider_required" };
    const q = swapQuote(data.from, data.to, data.amountMinor);
    if (q.destAmountMinor <= 0) return { outcome: "error" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.rpc("convert_wallet_funds", {
      _user_id: context.userId,
      _from: q.from,
      _to: q.to,
      _amount_minor: q.amountMinor,
      _fee_minor: q.feeMinor,
      _fx_rate: q.fxRate,
      _dest_amount_minor: q.destAmountMinor,
      _idempotency_key: data.idempotencyKey,
    });
    if (error || !row) {
      if (error?.message.includes("kyc_required")) return { outcome: "kyc_required" };
      if (error?.message.includes("insufficient_funds")) return { outcome: "insufficient_funds" };
      console.error("convert_wallet_funds failed", error?.code);
      return { outcome: "error" };
    }
    return { outcome: "completed", reference: (row as { reference: string }).reference };
  });
