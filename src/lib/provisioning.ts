/**
 * Automated bank-account-number provisioning: shared rules for the browser and server.
 * Users never generate numbers themselves — a job starts when identity verification passes.
 */

/** What we promise users. */
export const PROVISIONING_PROMISE_MINUTES = 2;
/** How long the Test sandbox bank takes to issue a number (inside the promise). */
export const TEST_PROVISIONING_SECONDS = 60;

/**
 * Account details can only be emailed once an email sender domain is set up and the
 * account-details email is wired in. Until then jobs are saved as "not_configured" and the
 * app says so instead of claiming an email was sent.
 */
export const ACCOUNT_EMAIL_DELIVERY_ENABLED = false;

export type ProvisioningStatus = "provisioning" | "completed" | "failed";
export type EmailStatus = "pending" | "sent" | "failed" | "not_configured";

export type AccountProvisioning = {
  status: ProvisioningStatus;
  email: string;
  emailStatus: EmailStatus;
  requestedAt: string;
  readyAt: string;
  completedAt: string | null;
};

export function secondsUntil(readyAt: string, now: number): number {
  return Math.max(0, Math.ceil((Date.parse(readyAt) - now) / 1000));
}

/** 65 → "1:05" */
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** 0 → 1 progress between request and expected completion. */
export function provisioningProgress(p: Pick<AccountProvisioning, "requestedAt" | "readyAt">, now: number): number {
  const start = Date.parse(p.requestedAt);
  const end = Date.parse(p.readyAt);
  if (!(end > start)) return 1;
  return Math.min(1, Math.max(0, (now - start) / (end - start)));
}

export function provisioningHeadline(email: string, emailStatus: EmailStatus): string {
  const within = `within ${PROVISIONING_PROMISE_MINUTES} minutes`;
  return emailStatus === "not_configured"
    ? `Identity Verified! Your dedicated account number is being created and will appear here ${within}.`
    : `Identity Verified! Your dedicated account number is being created and will be sent to ${email} ${within}.`;
}

/** The badge under an issued account; only "sent" may say the email went out. */
export function emailConfirmation(status: EmailStatus): { tone: "success" | "pending" | "muted" | "danger"; text: string } {
  switch (status) {
    case "sent":
      return { tone: "success", text: "Account details sent to your email." };
    case "pending":
      return { tone: "pending", text: "Sending account details to your email…" };
    case "failed":
      return { tone: "danger", text: "We couldn't email your account details. They're shown here." };
    case "not_configured":
      return { tone: "muted", text: "Not emailed — email delivery isn't set up yet." };
  }
}
