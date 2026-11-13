import { z } from "zod";

import { WALLET_ID_PATTERN } from "./recipients";
import { CURRENCIES, type CurrencyCode } from "./wallet";

/**
 * Pricing and validation shared by the browser (for previews) and the server (which recomputes
 * everything; the browser's numbers are never trusted).
 */

export type TxKind = "send" | "deposit" | "withdrawal";
export type TxStatus = "draft" | "processing" | "completed" | "failed" | "cancelled";

/**
 * Indicative reference rates (units per 1 USD). Placeholders until a payment provider supplies
 * live quotes; the UI labels them as indicative.
 */
export const REFERENCE_RATES_PER_USD: Record<CurrencyCode, number> = {
  USD: 1,
  GBP: 0.79,
  NGN: 1550,
  KES: 129,
  GHS: 15.5,
};

/** Fees in basis points (100 bps = 1%). */
export const FEES_BPS = {
  send: { wallet: 0, bank: 100 },
  withdrawal: { bank: 100 },
  deposit: { bank_transfer: 0, card: 150, mobile_money: 100 },
} as const;

export const SEND_METHODS = ["wallet", "bank"] as const;
export const DEPOSIT_METHODS = ["bank_transfer", "card", "mobile_money"] as const;
export type SendMethod = (typeof SEND_METHODS)[number];
export type DepositMethod = (typeof DEPOSIT_METHODS)[number];

export const METHOD_LABELS: Record<SendMethod | DepositMethod, string> = {
  wallet: "Eminent Wallet user",
  bank: "Bank account",
  bank_transfer: "Bank transfer",
  card: "Debit card",
  mobile_money: "Mobile money",
};

/** Largest single transaction, in minor units (10 billion major units). */
export const MAX_AMOUNT_MINOR = 1_000_000_000_000;

export function fxRate(from: CurrencyCode, to: CurrencyCode): number {
  if (from === to) return 1;
  return Number((REFERENCE_RATES_PER_USD[to] / REFERENCE_RATES_PER_USD[from]).toFixed(8));
}

export function feeFor(amountMinor: number, bps: number): number {
  return Math.round((amountMinor * bps) / 10_000);
}

export type Quote = {
  amountMinor: number;
  feeMinor: number;
  /** Leaves the source: the wallet for send/withdrawal, the payer's account for deposit. */
  totalMinor: number;
  fxRate: number;
  /** Arrives at the destination: recipient, bank account, or the wallet for deposits. */
  destAmountMinor: number;
  currency: CurrencyCode;
  destCurrency: CurrencyCode;
};

export function quote(input: {
  kind: TxKind;
  method: string;
  amountMinor: number;
  currency: CurrencyCode;
  destCurrency?: CurrencyCode;
}): Quote {
  const { kind, method, amountMinor, currency } = input;
  if (kind === "send") {
    const destCurrency = input.destCurrency ?? currency;
    const bps = FEES_BPS.send[method as SendMethod] ?? FEES_BPS.send.bank;
    const feeMinor = feeFor(amountMinor, bps);
    const rate = fxRate(currency, destCurrency);
    return {
      amountMinor,
      feeMinor,
      totalMinor: amountMinor + feeMinor,
      fxRate: rate,
      destAmountMinor: Math.round(amountMinor * rate),
      currency,
      destCurrency,
    };
  }
  if (kind === "withdrawal") {
    const feeMinor = feeFor(amountMinor, FEES_BPS.withdrawal.bank);
    return {
      amountMinor,
      feeMinor,
      totalMinor: amountMinor + feeMinor,
      fxRate: 1,
      destAmountMinor: amountMinor,
      currency,
      destCurrency: currency,
    };
  }
  const bps = FEES_BPS.deposit[method as DepositMethod] ?? 0;
  const feeMinor = feeFor(amountMinor, bps);
  return {
    amountMinor,
    feeMinor,
    totalMinor: amountMinor,
    fxRate: 1,
    destAmountMinor: amountMinor - feeMinor,
    currency,
    destCurrency: currency,
  };
}

/** "1,234.5" → 123450. Returns null for anything that isn't a positive amount with ≤ 2 decimals. */
export function parseAmount(raw: string): number | null {
  const cleaned = raw.replace(/[,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole = "0", frac = ""] = cleaned.split(".");
  const minor = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(minor) || minor <= 0) return null;
  return minor;
}

const currencyCodes = CURRENCIES.map((c) => c.code) as [CurrencyCode, ...CurrencyCode[]];
const currencySchema = z.enum(currencyCodes);
const nameSchema = z.string().trim().min(2, "Enter the full name").max(80, "Name is too long");
const bankNameSchema = z.string().trim().min(2, "Enter the bank name").max(80, "Bank name is too long");
const accountNumberSchema = z
  .string()
  .trim()
  .regex(/^[0-9 -]{6,24}$/, "Enter a valid account number")
  .transform((v) => v.replace(/\D/g, ""))
  .refine((v) => v.length >= 6 && v.length <= 20, "Enter a valid account number");
const amountSchema = z
  .number()
  .int()
  .positive("Enter an amount")
  .max(MAX_AMOUNT_MINOR, "Amount is too large");
const noteSchema = z.string().trim().max(140, "Keep the note under 140 characters").optional();

export const bankCounterpartySchema = z.object({
  type: z.literal("bank"),
  name: nameSchema,
  bankName: bankNameSchema,
  accountNumber: accountNumberSchema,
});

/**
 * Wallet-to-wallet recipient: only the Wallet ID the sender confirmed after lookup. The server
 * re-resolves it and fills in the name, so a browser can't attach a different name to an account.
 */
export const walletCounterpartySchema = z.object({
  type: z.literal("wallet"),
  walletId: z.string().trim().toUpperCase().regex(WALLET_ID_PATTERN, "Look up the recipient first"),
});

export const submitTransactionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("send"),
    currency: currencySchema,
    destCurrency: currencySchema,
    amountMinor: amountSchema,
    recipient: z.discriminatedUnion("type", [walletCounterpartySchema, bankCounterpartySchema]),
    note: noteSchema,
  }),
  z.object({
    kind: z.literal("deposit"),
    currency: currencySchema,
    amountMinor: amountSchema,
    method: z.enum(DEPOSIT_METHODS),
  }),
  z.object({
    kind: z.literal("withdrawal"),
    currency: currencySchema,
    amountMinor: amountSchema,
    destination: bankCounterpartySchema,
  }),
]);

export type TransactionRequest = z.infer<typeof submitTransactionSchema>;

export const submitEnvelopeSchema = z.object({
  environment: z.enum(["test", "live"]),
  idempotencyKey: z.string().uuid(),
  /** Test mode only: lets testers see how a provider timeout is handled. Ignored in Live. */
  testScenario: z.enum(["normal", "timeout"]).default("normal"),
  /** Transaction PIN; required for transfers and withdrawals. Checked server-side, never stored. */
  pin: z.string().regex(/^\d{4}$/).optional(),
  request: submitTransactionSchema,
});

export type SubmitEnvelope = z.input<typeof submitEnvelopeSchema>;

export function methodOf(req: TransactionRequest): string {
  if (req.kind === "send") return req.recipient.type;
  if (req.kind === "deposit") return req.method;
  return "bank";
}

export function quoteRequest(req: TransactionRequest): Quote {
  return quote({
    kind: req.kind,
    method: methodOf(req),
    amountMinor: req.amountMinor,
    currency: req.currency,
    destCurrency: req.kind === "send" ? req.destCurrency : req.currency,
  });
}

/**
 * Live transactions stay a Draft until a payment provider is connected; Test transactions go to
 * the sandbox provider as Processing. Neither ever starts as Completed.
 */
export function initialStatus(environment: "test" | "live"): { status: TxStatus; providerStatus: string } {
  return environment === "live"
    ? { status: "draft", providerStatus: "not_connected" }
    : { status: "processing", providerStatus: "submitted" };
}

export type SubmitOutcome =
  | "provider_required"
  | "submitted"
  | "provider_timeout"
  | "insufficient_funds"
  | "kyc_required"
  | "pin_not_set"
  | "pin_invalid"
  | "pin_locked"
  | "recipient_not_found"
  | "error";

/** Transfers and withdrawals need Tier 1 and the transaction PIN; deposits need neither. */
export function needsAuthorisation(kind: TxKind): boolean {
  return kind === "send" || kind === "withdrawal";
}

export type SubmitResult = {
  outcome: SubmitOutcome;
  transaction: {
    id: string;
    reference: string;
    status: TxStatus;
    providerStatus: string | null;
    providerReference: string | null;
    createdAt: string;
  } | null;
  pin?: { attemptsLeft?: number; lockedUntil?: string };
};

export const STATUS_LABELS: Record<TxStatus, string> = {
  draft: "Draft",
  processing: "Processing",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
};

/** Masks all but the last 4 digits of an account number. */
export function maskAccount(accountNumber: string): string {
  const digits = accountNumber.replace(/\D/g, "");
  return digits.length <= 4 ? digits : `•••• ${digits.slice(-4)}`;
}
