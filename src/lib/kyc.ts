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
  1: "ID number verified. Unlocks Send Money, Withdraw and Generate Account Number.",
  2: "ID number and Face Liveness Check passed. Full access.",
};

export type IdStatus = "not_started" | "pending" | "verified" | "failed" | "provider_required";
export type LivenessStatus = "not_started" | "passed" | "failed" | "provider_required";

export function tierOf(idStatus: IdStatus, livenessStatus: LivenessStatus): KycTier {
  if (idStatus !== "verified") return 0;
  return livenessStatus === "passed" ? 2 : 1;
}

/** Features that stay locked until the user reaches a tier. */
export const GATED_FEATURES = {
  send: { tier: 1, label: "Send Money" },
  withdraw: { tier: 1, label: "Withdraw" },
  account_number: { tier: 1, label: "Generate Account Number" },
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

export const identityOutcomes = ["verified", "pending", "failed"] as const;
export type IdentityTestOutcome = (typeof identityOutcomes)[number];

export const identitySubmissionSchema = z
  .object({
    environment: z.enum(["test", "live"]),
    country: z.string().length(2).toUpperCase(),
    documents: z
      .array(z.object({ type: z.enum(ID_TYPES), number: z.string().max(40) }))
      .min(1)
      .max(2),
    /** Test mode only: the simulated provider result. Ignored in Live. */
    testOutcome: z.enum(identityOutcomes).default("verified"),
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
  testOutcome: z.enum(["passed", "failed"]).default("passed"),
});

export const ID_STATUS_LABELS: Record<IdStatus, string> = {
  not_started: "Not started",
  pending: "Pending",
  verified: "Verified",
  failed: "Failed",
  provider_required: "Provider connection required",
};

export const LIVENESS_STATUS_LABELS: Record<LivenessStatus, string> = {
  not_started: "Not started",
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

/** Deterministic 10-digit Test account number for a user (never a real bank account). */
export async function testAccountNumber(userId: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`ew-test-acct:${userId}`)));
  let digits = "";
  for (const b of digest) {
    digits += (b % 10).toString();
    if (digits.length === 8) break;
  }
  return `99${digits}`;
}
