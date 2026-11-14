import { Link } from "@tanstack/react-router";
import { Check, Copy, Info, Landmark, Loader2, MailCheck, MailX, PlugZap, ScanFace, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { LockedFeature } from "@/components/kyc/LockedFeature";
import { Placeholder } from "@/components/shell/Placeholder";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/wallet/flows/parts";
import { ProvisioningBanner } from "@/components/wallet/ProvisioningBanner";
import { LIVE_PROVIDER_REQUIRED_MESSAGE, VERIFICATION_FAILURE_MESSAGES, verificationStage } from "@/lib/kyc";
import { useKyc } from "@/lib/kyc-queries";
import { emailConfirmation, type EmailStatus } from "@/lib/provisioning";
import { useAccountProvisioning } from "@/lib/provisioning-queries";
import { cn } from "@/lib/utils";
import { formatAccountNumber, type VirtualAccount } from "@/lib/virtual-account";

/**
 * Dedicated bank account number. There is no "generate" button: the number is issued
 * automatically once identity verification passes, and appears here when it's ready.
 */
export function VirtualAccountCard({
  onNavigate,
  showProvisioningBanner = true,
}: {
  onNavigate?: () => void;
  /** The Dashboard shows the banner at the top of the page instead. */
  showProvisioningBanner?: boolean;
}) {
  const { data: kyc, tier, mode, isPending: kycPending } = useKyc();
  const live = mode === "live";
  const { account, job, running, isPending } = useAccountProvisioning();
  const stage = verificationStage(kyc);

  if (kycPending || isPending) return <Placeholder className="h-44 w-full rounded-2xl" />;
  if (account) return <AccountCard account={account} emailStatus={job?.emailStatus ?? null} />;

  if (live) {
    return (
      <StateCard icon={PlugZap} title="Provider connection required">
        <Notice tone="warning" title="Account numbers can't be issued in Live mode yet">
          {LIVE_PROVIDER_REQUIRED_MESSAGE}
        </Notice>
      </StateCard>
    );
  }

  if (running) {
    return showProvisioningBanner ? (
      <ProvisioningBanner />
    ) : (
      <StateCard icon={Loader2} spin title="Your account number is being created">
        <p className="text-xs text-muted-foreground">It appears here automatically — nothing to press.</p>
      </StateCard>
    );
  }

  if (job?.status === "failed") {
    return (
      <Notice tone="danger" title="We couldn't create your account number">
        Your verification changed before the account was issued. Verify your identity again to restart it.
      </Notice>
    );
  }

  if (tier >= 1) {
    // Verified and waiting for the job to start — the hook starts it automatically.
    return (
      <StateCard icon={Loader2} spin title="Preparing your account number">
        <p className="text-xs text-muted-foreground">This starts automatically after verification.</p>
      </StateCard>
    );
  }

  if (stage === "verifying") {
    return (
      <StateCard icon={ScanFace} title="Verifying your identity">
        <p className="text-xs text-muted-foreground">
          Your account number is issued automatically as soon as your ID and selfie are verified.
        </p>
        <VerifyLink onNavigate={onNavigate} label="View status" />
      </StateCard>
    );
  }

  if (stage === "failed" && kyc?.failureReason) {
    return (
      <StateCard icon={ShieldAlert} title="Verification failed">
        <Notice tone="danger" title="No account number issued">
          {VERIFICATION_FAILURE_MESSAGES[kyc.failureReason]}
        </Notice>
        <VerifyLink onNavigate={onNavigate} label="Try again" />
      </StateCard>
    );
  }

  return <LockedFeature feature="account_number" tier={tier} live={live} onNavigate={onNavigate} compact />;
}

function StateCard({
  icon: Icon,
  spin,
  title,
  children,
}: {
  icon: typeof Landmark;
  spin?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="animate-page-in rounded-2xl border p-4">
      <div className="flex gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted">
          <Icon className={cn("size-[18px]", spin && "animate-spin")} />
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="pt-2 text-sm font-semibold text-foreground">{title}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

function VerifyLink({ onNavigate, label }: { onNavigate?: (() => void) | undefined; label: string }) {
  return (
    <div className="flex justify-end">
      <Button asChild size="sm" variant="outline">
        <Link to="/verify" onClick={onNavigate}>
          {label}
        </Link>
      </Button>
    </div>
  );
}

function AccountCard({ account, emailStatus }: { account: VirtualAccount; emailStatus: EmailStatus | null }) {
  const [copied, setCopied] = useState(false);
  const isTest = account.environment === "test";

  async function copy() {
    try {
      await navigator.clipboard.writeText(account.accountNumber);
      setCopied(true);
      toast.success("Account number copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy — select and copy it instead.");
    }
  }

  return (
    <div className="animate-page-in space-y-3">
      <div className="surface-inverse relative overflow-hidden rounded-2xl bg-balance p-5 text-inverse-foreground shadow-elevated">
        <div className="flex items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2 text-xs font-medium text-inverse-muted">
            <Landmark className="size-3.5 shrink-0" />
            <span className="truncate">{account.bankName}</span>
          </p>
          {isTest && (
            <span className="shrink-0 rounded-full bg-warning px-2 py-0.5 font-mono text-[10px] font-semibold text-warning-foreground uppercase">
              Test only
            </span>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <p className="font-mono text-[10px] tracking-wider text-inverse-muted uppercase">Account number</p>
          <button
            type="button"
            onClick={copy}
            aria-label="Copy account number"
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              copied
                ? "bg-success text-success-foreground"
                : "bg-inverse-foreground/10 text-inverse-foreground hover:bg-inverse-foreground/20",
            )}
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <p className="mt-1 font-mono text-2xl font-semibold tracking-wider whitespace-nowrap tabular">
          {formatAccountNumber(account.accountNumber)}
        </p>

        <div className="mt-5 border-t border-inverse-foreground/10 pt-3">
          <p className="font-mono text-[10px] tracking-wider text-inverse-muted uppercase">Account name</p>
          <p className="mt-0.5 truncate text-sm font-semibold">{account.accountName}</p>
        </div>
      </div>

      {emailStatus && <EmailBadge status={emailStatus} />}

      <p className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        <span>
          Bank transfers to this account number credit your wallet automatically once our banking partner confirms the
          payment.
          {isTest && " This is a sandbox number — it can't receive real money."}
        </span>
      </p>
    </div>
  );
}

function EmailBadge({ status }: { status: EmailStatus }) {
  const { tone, text } = emailConfirmation(status);
  const Icon = tone === "success" ? MailCheck : tone === "pending" ? Loader2 : MailX;
  return (
    <p
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        tone === "success" && "bg-success-soft text-success",
        tone === "pending" && "bg-warning/25 text-warning-foreground",
        tone === "muted" && "bg-muted text-muted-foreground",
        tone === "danger" && "bg-destructive/10 text-destructive",
      )}
    >
      <Icon className={cn("size-3.5", tone === "pending" && "animate-spin")} />
      {text}
    </p>
  );
}
