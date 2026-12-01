import { z } from "zod";

import { COUNTRIES } from "./countries";

/**
 * KYC tiers and identity-number rules, shared by the browser and the server (which re-validates
 * everything). Raw ID numbers are only ever held in memory; storage and display use masks.
 */

export type KycTier = 0 | 1 | 2;

export const TIER_LABELS: Record<KycTier, string> = {
  0: "Unverified",
  1: "Basic Verified",
  2: "Full Verified",
};

export const TIER_BENEFITS: Record<KycTier, string> = {
  0: "Deposits only. Send, Withdraw and account numbers are locked.",
  1: "ID number verified. Unlocks Send Money, Withdraw and your bank account number.",
  2: "ID number and live selfie both verified. Full access.",
};

export type IdStatus = "not_started" | "pending" | "verified" | "failed" | "provider_required";
/** "captured": the selfie was taken and waits for the automated identity decision. */
export type LivenessStatus = "not_started" | "captured" | "passed" | "failed" | "provider_required";

export function tierOf(idStatus: IdStatus, livenessStatus: LivenessStatus): KycTier {
  if (idStatus !== "verified") return 0;
  return livenessStatus === "passed" ? 2 : 1;
}

/** Features that stay locked until the user reaches a tier. */
export const GATED_FEATURES = {
  send: { tier: 1, label: "Send Money" },
  withdraw: { tier: 1, label: "Withdraw" },
  account_number: { tier: 1, label: "Bank account number" },
  currency_accounts: { tier: 2, label: "USD, NGN, GBP & GHS account details" },
  fx_swap: { tier: 2, label: "Convert / FX Swap" },
} as const satisfies Record<string, { tier: KycTier; label: string }>;

export type GatedFeature = keyof typeof GATED_FEATURES;

export function isUnlocked(feature: GatedFeature, tier: KycTier): boolean {
  return tier >= GATED_FEATURES[feature].tier;
}

export const ID_TYPES = ["bvn", "nin", "ghana_card", "national_id", "passport", "drivers_license"] as const;
export type IdType = (typeof ID_TYPES)[number];

export const ID_TYPE_LABELS: Record<IdType, string> = {
  bvn: "BVN",
  nin: "NIN",
  ghana_card: "Ghana Card number",
  national_id: "National ID number",
  passport: "Passport number",
  drivers_license: "Driver's licence number",
};

export type IdFieldSpec = {
  type: IdType;
  label: string;
  hint: string;
  placeholder: string;
  numeric: boolean;
  maxLength: number;
};

const FIELD_SPECS: Record<IdType, IdFieldSpec> = {
  bvn: {
    type: "bvn",
    label: "Bank Verification Number (BVN)",
    hint: "11 digits. Dial *565*0# from your bank-registered line to find it.",
    placeholder: "11-digit BVN",
    numeric: true,
    maxLength: 11,
  },
  nin: {
    type: "nin",
    label: "National Identification Number (NIN)",
    hint: "11 digits, shown on your NIN slip or NIMC app.",
    placeholder: "11-digit NIN",
    numeric: true,
    maxLength: 11,
  },
  ghana_card: {
    type: "ghana_card",
    label: "Ghana Card number",
    hint: "Format GHA-123456789-0, printed on the front of your Ghana Card.",
    placeholder: "GHA-123456789-0",
    numeric: false,
    maxLength: 15,
  },
  national_id: {
    type: "national_id",
    label: "National ID number",
    hint: "7 or 8 digits, printed on your Kenyan National ID card.",
    placeholder: "e.g. 12345678",
    numeric: true,
    maxLength: 8,
  },
  passport: {
    type: "passport",
    label: "Passport number",
    hint: "6–20 letters and numbers, as printed on your passport photo page.",
    placeholder: "e.g. 123456789",
    numeric: false,
    maxLength: 20,
  },
  drivers_license: {
    type: "drivers_license",
    label: "Driver's licence number",
    hint: "6–20 letters and numbers, as printed on your licence.",
    placeholder: "e.g. MORGA753116SM9IJ",
    numeric: false,
    maxLength: 20,
  },
};

export const OTHER_COUNTRY = "ZZ";

export const KYC_COUNTRIES = [
  ...COUNTRIES.map((c) => ({ code: c.code, name: c.name })),
  { code: OTHER_COUNTRY, name: "Other country" },
];

export function kycCountryName(code: string | null | undefined): string {
  return KYC_COUNTRIES.find((c) => c.code === code)?.name ?? "Other country";
}

/** Government-ID document choice offered where no national number is supported. */
export const DOCUMENT_CHOICES: IdType[] = ["passport", "drivers_license"];

/**
 * ID fields the user must fill in for a country. For countries without a supported national
 * number, `documentChoice` picks between passport and driver's licence.
 */
export function requiredIdFields(country: string, documentChoice: IdType = "passport"): IdFieldSpec[] {
  if (country === "NG") return [FIELD_SPECS.bvn, FIELD_SPECS.nin];
  if (country === "GH") return [FIELD_SPECS.ghana_card];
  if (country === "KE") return [FIELD_SPECS.national_id];
  return [FIELD_SPECS[DOCUMENT_CHOICES.includes(documentChoice) ? documentChoice : "passport"]];
}

export function usesDocumentChoice(country: string): boolean {
  return !["NG", "GH", "KE"].includes(country);
}

/** Strips spaces and dashes and upper-cases; Ghana Card numbers are rebuilt as GHA-#########-#. */
export function normalizeId(type: IdType, raw: string): string {
  const compact = raw.replace(/[\s-]/g, "").toUpperCase();
  if (type === "ghana_card") {
    const m = /^GHA(\d{9})(\d)$/.exec(compact);
    return m ? `GHA-${m[1]}-${m[2]}` : compact;
  }
  return compact;
}

/** Returns an error message, or null when the number has the right format. */
export function idFormatError(type: IdType, raw: string): string | null {
  const value = raw.trim();
  if (!value) return `Enter your ${ID_TYPE_LABELS[type]}`;
  const v = normalizeId(type, value);
  switch (type) {
    case "bvn":
    case "nin":
      return /^\d{11}$/.test(value) ? null : `Your ${ID_TYPE_LABELS[type]} must be exactly 11 digits (numbers only)`;
    case "ghana_card":
      return /^GHA-\d{9}-\d$/.test(v) ? null : "Enter it as GHA-123456789-0";
    case "national_id":
      return /^\d{7,8}$/.test(v) ? null : "Your National ID number is 7 or 8 digits";
    case "passport":
    case "drivers_license":
      return /^[A-Z0-9]{6,20}$/.test(v) ? null : "Use 6–20 letters and numbers";
  }
}

/** "12345678901" → "*******8901". Never reveals more than the last 4 characters. */
export function maskId(value: string): string {
  const v = value.replace(/[\s-]/g, "");
  if (v.length <= 4) return "*".repeat(v.length);
  return `${"*".repeat(v.length - 4)}${v.slice(-4)}`;
}

export type MaskedDocument = { type: IdType; masked: string };

export const identitySubmissionSchema = z
  .object({
    environment: z.enum(["test", "live"]),
    country: z.string().length(2).toUpperCase(),
    documents: z
      .array(z.object({ type: z.enum(ID_TYPES), number: z.string().max(40) }))
      .min(1)
      .max(2),
  })
  .superRefine((val, ctx) => {
    if (!KYC_COUNTRIES.some((c) => c.code === val.country)) {
      ctx.addIssue({ code: "custom", path: ["country"], message: "Choose a supported country" });
      return;
    }
    const docChoice = val.documents.find((d) => DOCUMENT_CHOICES.includes(d.type))?.type;
    const required = requiredIdFields(val.country, docChoice).map((f) => f.type);
    const given = val.documents.map((d) => d.type);
    if (required.length !== given.length || !required.every((t) => given.includes(t))) {
      ctx.addIssue({ code: "custom", path: ["documents"], message: "Provide the ID numbers required for your country" });
      return;
    }
    val.documents.forEach((d, i) => {
      const err = idFormatError(d.type, d.number);
      if (err) ctx.addIssue({ code: "custom", path: ["documents", i, "number"], message: err });
    });
  });

export type IdentitySubmission = z.input<typeof identitySubmissionSchema>;

export const livenessSubmissionSchema = z.object({
  environment: z.enum(["test", "live"]),
});

/** Shown wherever Live verification or account issuing is blocked. */
export const LIVE_PROVIDER_REQUIRED_MESSAGE =
  "Live KYC & Banking Provider connection required to verify government IDs and issue account numbers.";

export const FAILURE_REASONS = ["invalid_id", "mismatch"] as const;
export type FailureReason = (typeof FAILURE_REASONS)[number];

export const VERIFICATION_FAILURE_MESSAGES: Record<FailureReason, string> = {
  invalid_id: "Verification Failed: The BVN or NIN provided could not be verified against official records.",
  mismatch: "Verification Failed: Your details or live selfie do not match your registered ID records.",
};

/** Test mode controls that stand in for the provider's decision. */
export const TEST_VERIFICATION_OUTCOMES = ["valid", "invalid_id", "mismatch"] as const;
export type TestVerificationOutcome = (typeof TEST_VERIFICATION_OUTCOMES)[number];

export const testDecisionSchema = z.object({ outcome: z.enum(TEST_VERIFICATION_OUTCOMES) });

/**
 * Where the user is in verification:
 * not_started → awaiting_selfie (ID submitted) → verifying (ID + selfie in) → verified | failed.
 * Live stops at provider_required because no KYC provider can decide.
 */
export type VerificationStage = "not_started" | "awaiting_selfie" | "verifying" | "provider_required" | "verified" | "failed";

export function verificationStage(
  v: { idStatus: IdStatus; livenessStatus: LivenessStatus } | null | undefined,
): VerificationStage {
  if (!v || v.idStatus === "not_started") return "not_started";
  if (v.idStatus === "verified") return "verified";
  if (v.idStatus === "failed" || v.livenessStatus === "failed") return "failed";
  if (v.livenessStatus === "not_started") return "awaiting_selfie";
  if (v.idStatus === "provider_required" || v.livenessStatus === "provider_required") return "provider_required";
  return "verifying";
}

export const ID_STATUS_LABELS: Record<IdStatus, string> = {
  not_started: "Not started",
  pending: "Pending",
  verified: "Verified",
  failed: "Failed",
  provider_required: "Provider connection required",
};

export const LIVENESS_STATUS_LABELS: Record<LivenessStatus, string> = {
  not_started: "Not started",
  captured: "Captured",
  passed: "Passed",
  failed: "Failed",
  provider_required: "Provider connection required",
};

/** Maps the current mode's verification onto the general KYC status badge. */
export function kycStatusFor(idStatus: IdStatus | undefined): "not_started" | "pending" | "verified" | "rejected" {
  if (!idStatus || idStatus === "not_started") return "not_started";
  if (idStatus === "verified") return "verified";
  if (idStatus === "failed") return "rejected";
  return "pending";
}
