import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Info, Landmark, Loader2, PlugZap } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { LockedFeature } from "@/components/kyc/LockedFeature";
import { Placeholder } from "@/components/shell/Placeholder";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/wallet/flows/parts";
import { useAuth } from "@/lib/auth";
import { isUnlocked } from "@/lib/kyc";
import { useKyc } from "@/lib/kyc-queries";
import { cn } from "@/lib/utils";
import { formatAccountNumber, virtualAccountQueryOptions, type VirtualAccount } from "@/lib/virtual-account";
import { generateVirtualAccount } from "@/lib/wallet-accounts.functions";

/** Dedicated bank account number: generate button, then a bank card with one-tap copy. */
export function VirtualAccountCard({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  const { tier, mode, isPending: kycPending } = useKyc();
  const live = mode === "live";
  const queryClient = useQueryClient();
  const options = virtualAccountQueryOptions(user?.id ?? "", mode);
  const { data: account, isPending } = useQuery({ ...options, enabled: !!user });
  const generate = useServerFn(generateVirtualAccount);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<"provider_required" | "kyc_required" | "error" | null>(null);

  async function run() {
    setBusy(true);
    setNotice(null);
    try {
      const res = await generate({ data: { environment: mode } });
      if (res.outcome === "generated") queryClient.setQueryData(options.queryKey, res.account);
      else setNotice(res.outcome);
    } catch {
      setNotice("error");
    } finally {
      setBusy(false);
    }
  }

  if (kycPending || (isPending && !!user)) return <Placeholder className="h-44 w-full rounded-2xl" />;
  if (!isUnlocked("account_number", tier)) {
    return <LockedFeature feature="account_number" tier={tier} live={live} onNavigate={onNavigate} compact />;
  }
  if (account) return <AccountCard account={account} />;

  return (
    <div className="rounded-2xl border p-4">
      <div className="flex gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted">
          <Landmark className="size-[18px]" />
        </span>
        <div>
          <p className="text-sm font-semibold text-foreground">Get your own bank account number</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            A 10-digit account number in your legal name. Anyone can pay you into your wallet by bank transfer.
          </p>
        </div>
      </div>
      {notice === "provider_required" && (
        <div className="mt-3">
          <Notice tone="warning" title="Banking provider connection required">
            Account numbers in Live mode are issued by a partner bank, and none is connected yet. No account number was
            created.
          </Notice>
        </div>
      )}
      {notice === "kyc_required" && (
        <div className="mt-3">
          <Notice tone="danger" title="Verification required">Reach Tier 1 to generate a bank account number.</Notice>
        </div>
      )}
      {notice === "error" && (
        <div className="mt-3">
          <Notice tone="danger" title="Something went wrong">
            We couldn't generate an account number. Please try again.
          </Notice>
        </div>
      )}
      <Button className="mt-4 h-auto min-h-9 w-full py-2 whitespace-normal" onClick={run} disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <PlugZap className="size-4" />}
        Generate Bank Account Number
      </Button>
    </div>
  );
}

function AccountCard({ account }: { account: VirtualAccount }) {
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

        <p className="mt-5 font-mono text-[10px] tracking-wider text-inverse-muted uppercase">Account number</p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <p className="font-mono text-2xl font-semibold tracking-wider tabular md:text-[1.7rem]">
            {formatAccountNumber(account.accountNumber)}
          </p>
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

        <div className="mt-5 border-t border-inverse-foreground/10 pt-3">
          <p className="font-mono text-[10px] tracking-wider text-inverse-muted uppercase">Account name</p>
          <p className="mt-0.5 truncate text-sm font-semibold">{account.accountName}</p>
        </div>
      </div>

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
