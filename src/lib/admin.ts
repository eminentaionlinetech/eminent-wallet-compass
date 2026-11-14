import type { AppMode } from "./nav";

export const AUDIT_ACTIONS = [
  { action: "account.created", label: "Accounts created" },
  { action: "account.setup_completed", label: "Account setups completed" },
  { action: "account.username_changed", label: "Usernames changed" },
  { action: "account.virtual_account_created", label: "Bank account numbers issued" },
  { action: "account.virtual_account_status_changed", label: "Bank account number status changes" },
  { action: "account.virtual_account_removed", label: "Test account numbers removed" },
  { action: "account.provisioning_started", label: "Account number requests started" },
  { action: "account.provisioning_completed", label: "Account numbers provisioned" },
  { action: "account.provisioning_failed", label: "Account number requests failed" },
  { action: "account.details_emailed", label: "Account details emailed" },
  { action: "transaction.created", label: "Transactions submitted" },
  { action: "transaction.status_changed", label: "Transaction status changes" },
  { action: "kyc.document_submitted", label: "KYC documents submitted" },
  { action: "kyc.document_reviewed", label: "KYC documents reviewed" },
  { action: "kyc.status_changed", label: "KYC status changes" },
  { action: "kyc.identity_submitted", label: "ID numbers submitted" },
  { action: "kyc.liveness_checked", label: "Face liveness checks" },
  { action: "kyc.tier_changed", label: "KYC tier changes" },
  { action: "security.pin_set", label: "Transaction PINs set" },
  { action: "security.pin_changed", label: "Transaction PINs changed" },
  { action: "security.pin_locked", label: "PIN lockouts" },
  { action: "role.granted", label: "Roles granted" },
  { action: "role.revoked", label: "Roles revoked" },
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number]["action"];

export function auditLabel(action: string): string {
  return AUDIT_ACTIONS.find((a) => a.action === action)?.label ?? action;
}

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  passport: "Passport",
  national_id: "National ID card",
  drivers_license: "Driver's licence",
  proof_of_address: "Proof of address",
  business_registration: "Business registration",
};

export type AdminUserRow = {
  id: string;
  name: string;
  email: string | null;
  accountType: string;
  kycStatus: "not_started" | "pending" | "verified" | "rejected";
  roles: string[];
  setupComplete: boolean;
  joinedAt: string;
  lastSignInAt: string | null;
  transactionCount: number;
};

export type PendingKycDocument = {
  id: string;
  userId: string;
  userName: string;
  email: string | null;
  accountType: string | null;
  documentType: string;
  fileName: string;
  submittedAt: string;
};

export type AuditMetric = {
  action: string;
  label: string;
  last24h: number;
  last7d: number;
  allTime: number;
  lastAt: string | null;
};

export type AuditEvent = {
  id: string;
  action: string;
  actor: string | null;
  targetType: string;
  environment: string | null;
  createdAt: string;
};

export type AdminOverview = {
  environment: AppMode;
  stats: {
    totalUsers: number;
    pendingKyc: number;
    transactionsToday: number;
    failedTransactions: number;
    auditEvents24h: number;
  };
  users: AdminUserRow[];
  pendingDocuments: PendingKycDocument[];
  auditMetrics: AuditMetric[];
  recentEvents: AuditEvent[];
};

/** Counts audit rows per action within the last 24 hours / 7 days. */
export function summariseAudit(
  rows: { action: string; created_at: string }[],
  allTime: Record<string, number>,
  now = Date.now(),
): AuditMetric[] {
  const day = now - 86_400_000;
  const week = now - 7 * 86_400_000;
  const actions = new Set<string>([...AUDIT_ACTIONS.map((a) => a.action), ...rows.map((r) => r.action)]);
  return [...actions].map((action) => {
    const mine = rows.filter((r) => r.action === action);
    const times = mine.map((r) => new Date(r.created_at).getTime());
    return {
      action,
      label: auditLabel(action),
      last24h: times.filter((t) => t >= day).length,
      last7d: times.filter((t) => t >= week).length,
      allTime: Math.max(allTime[action] ?? 0, mine.length),
      lastAt: times.length ? new Date(Math.max(...times)).toISOString() : null,
    };
  });
}
