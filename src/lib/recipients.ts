import { z } from "zod";

import type { KycTier } from "./kyc";

/**
 * Wallet-to-wallet recipient handles. Shared by the browser (instant format checks) and the
 * server, which does the actual lookup and re-checks the recipient when the transfer is submitted.
 */

export const LOOKUP_METHODS = ["wallet_id", "phone", "username"] as const;
export type LookupMethod = (typeof LOOKUP_METHODS)[number];

export const LOOKUP_LABELS: Record<LookupMethod, string> = {
  wallet_id: "Wallet ID",
  phone: "Phone number",
  username: "@Username",
};

export const LOOKUP_PLACEHOLDERS: Record<LookupMethod, string> = {
  wallet_id: "EW12345678",
  phone: "+234 801 234 5678",
  username: "@adaobi",
};

/** Lower-case noun for sentences: "that Wallet ID", "that phone number", "that username". */
export const LOOKUP_NOUNS: Record<LookupMethod, string> = {
  wallet_id: "Wallet ID",
  phone: "phone number",
  username: "username",
};

export const WALLET_ID_PATTERN = /^EW\d{8}$/;
export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;

/** "ew 1234-5678" → "EW12345678"; null if it isn't a Wallet ID. */
export function normalizeWalletId(raw: string): string | null {
  const v = raw.replace(/[\s-]/g, "").toUpperCase();
  return WALLET_ID_PATTERN.test(v) ? v : null;
}

/** "@Ada_Obi" → "ada_obi"; null if it isn't a valid username. */
export function normalizeUsername(raw: string): string | null {
  const v = raw.trim().replace(/^@/, "").toLowerCase();
  return USERNAME_PATTERN.test(v) ? v : null;
}

/**
 * Phone lookup key: the last 10 digits, so "+234 801 234 5678" and "08012345678" match the same
 * account. Must stay in step with the database's generated `phone_key` column.
 */
export function phoneLookupKey(raw: string): string | null {
  if (!/^\+?[0-9\s()-]+$/.test(raw.trim())) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return null;
  return digits.slice(-10);
}

export function normalizeHandle(
  by: LookupMethod,
  raw: string,
): { ok: true; value: string } | { ok: false; error: string } {
  const value =
    by === "wallet_id" ? normalizeWalletId(raw) : by === "username" ? normalizeUsername(raw) : phoneLookupKey(raw);
  if (value) return { ok: true, value };
  if (!raw.trim()) return { ok: false, error: `Enter the recipient's ${LOOKUP_NOUNS[by]}` };
  return {
    ok: false,
    error:
      by === "wallet_id"
        ? "Wallet IDs look like EW12345678"
        : by === "username"
          ? "Usernames are 3–20 letters, numbers or underscores"
          : "Enter a valid phone number, including country code",
  };
}

export const recipientLookupSchema = z.object({
  environment: z.enum(["test", "live"]),
  by: z.enum(LOOKUP_METHODS),
  value: z.string().trim().min(1).max(40),
});

/** What the sender sees before entering an amount. Never includes the recipient's phone or email. */
export type RecipientPreview = {
  walletId: string;
  name: string;
  username: string | null;
  tier: KycTier;
};

export type LookupOutcome = "found" | "not_found" | "ambiguous" | "self" | "invalid" | "kyc_required" | "error";

export type LookupResult =
  | { outcome: "found"; recipient: RecipientPreview }
  | { outcome: Exclude<LookupOutcome, "found"> };

export function lookupErrorMessage(outcome: Exclude<LookupOutcome, "found">, by: LookupMethod): string {
  switch (outcome) {
    case "not_found":
      return `No Eminent Wallet account matches that ${LOOKUP_NOUNS[by]}. Check it and try again.`;
    case "ambiguous":
      return "More than one account uses that phone number. Ask the recipient for their Wallet ID or @username instead.";
    case "self":
      return "That's your own wallet. Choose someone else.";
    case "invalid":
      return "Check the details and try again.";
    case "kyc_required":
      return "Verify your identity to Tier 1 in this mode to send money.";
    case "error":
      return "We couldn't look that up right now. Please try again.";
  }
}

/** Used on Profile when a user picks their own @username. Empty clears it. */
export const usernameInputSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/^@/, "").toLowerCase())
  .refine((v) => v === "" || USERNAME_PATTERN.test(v), "Use 3–20 letters, numbers or underscores");

export function fullName(p: {
  legal_first_name: string | null;
  legal_middle_name?: string | null;
  legal_last_name: string | null;
}): string {
  return [p.legal_first_name, p.legal_middle_name, p.legal_last_name]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(" ");
}
