import { z } from "zod";

import { fxRate, MAX_AMOUNT_MINOR } from "./payments";
import type { CurrencyCode } from "./wallet";

/** The wallets people hold, each with its own account details once Tier 2 verified. */
export const WALLET_CURRENCIES = ["USD", "NGN", "GBP", "GHS"] as const satisfies readonly CurrencyCode[];
export type WalletCurrency = (typeof WALLET_CURRENCIES)[number];

export function isWalletCurrency(code: string): code is WalletCurrency {
  return (WALLET_CURRENCIES as readonly string[]).includes(code);
}

/** FX swap fee in basis points. Placeholder until pricing is approved. */
export const FX_SWAP_FEE_BPS = 0;

export type SwapQuote = {
  from: WalletCurrency;
  to: WalletCurrency;
  amountMinor: number;
  feeMinor: number;
  totalMinor: number;
  fxRate: number;
  destAmountMinor: number;
};

/** Recomputed on the server; the browser's preview is never trusted. */
export function swapQuote(from: WalletCurrency, to: WalletCurrency, amountMinor: number): SwapQuote {
  const rate = fxRate(from, to);
  const feeMinor = Math.round((amountMinor * FX_SWAP_FEE_BPS) / 10_000);
  return {
    from,
    to,
    amountMinor,
    feeMinor,
    totalMinor: amountMinor + feeMinor,
    fxRate: rate,
    destAmountMinor: Math.round(amountMinor * rate),
  };
}

const walletCurrency = z.enum(WALLET_CURRENCIES);
const amount = z.number().int().positive().max(MAX_AMOUNT_MINOR);

export const swapSchema = z
  .object({ from: walletCurrency, to: walletCurrency, amountMinor: amount, environment: z.enum(["test", "live"]), idempotencyKey: z.string().uuid() })
  .refine((v) => v.from !== v.to, { message: "Choose two different wallets", path: ["to"] });

export const testDepositSchema = z.object({
  currency: walletCurrency,
  amountMinor: amount,
  payer: z.string().trim().max(80).optional(),
  idempotencyKey: z.string().uuid(),
});

/** Quick amounts (major units) for the Test deposit simulator. */
export const TEST_DEPOSIT_PRESETS: Record<WalletCurrency, number[]> = {
  USD: [50, 250, 1000],
  NGN: [50_000, 250_000, 1_000_000],
  GBP: [50, 250, 1000],
  GHS: [500, 2500, 10_000],
};

export type SwapResult = {
  outcome: "completed" | "provider_required" | "kyc_required" | "insufficient_funds" | "error";
  reference?: string;
};
export type DepositResult = { outcome: "completed" | "live_blocked" | "no_account" | "error"; reference?: string };
