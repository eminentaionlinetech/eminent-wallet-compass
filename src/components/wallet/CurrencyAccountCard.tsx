import { Link } from "@tanstack/react-router";
import { ArrowLeftRight, Check, Copy, FlaskConical, Landmark } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { LockedFeature } from "@/components/kyc/LockedFeature";
import { Placeholder } from "@/components/shell/Placeholder";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/wallet/flows/parts";
import { SimulateDepositDialog } from "@/components/wallet/SimulateDepositDialog";
import { VirtualAccountCard } from "@/components/wallet/VirtualAccountCard";
import { useCurrencyAccounts } from "@/lib/currency-accounts";
import type { WalletCurrency } from "@/lib/fx";
import { emailConfirmation } from "@/lib/provisioning";
import { LIVE_PROVIDER_REQUIRED_MESSAGE } from "@/lib/kyc";
import { cn } from "@/lib/utils";
import { formatAccountNumber } from "@/lib/virtual-account";

/** Account details for the selected currency wallet (Tier 2), plus Test-mode deposit and swap shortcuts. */
export function CurrencyAccountCard({ currency, onNavigate }: { currency: WalletCurrency; onNavigate?: () => void }) {
  const { accounts, unlocked, mode, tier, isPending, ready, emailStatus, isError, refresh } = useCurrencyAccounts();
  const [simOpen, setSimOpen] = useState(false);
  const live = mode === "live";

  if (isError && !live) return <Notice tone="danger" title="Account details could not be loaded"><Button size="sm" variant="outline" onClick={refresh}>Refresh</Button></Notice>;
  if (unlocked && !live && !ready) return <VirtualAccountCard {...(onNavigate ? { onNavigate } : {})} />;
  if (isPending) return <Placeholder className="h-48 w-full rounded-2xl" />;
  if (!unlocked) {
    // Tier 0/1: show the account-number journey (verification / provisioning states).
    return tier >= 1 ? <VirtualAccountCard showProvisioningBanner={false} /> : <LockedFeature feature="currency_accounts" tier={tier} live={live} compact />;
  }
  if (live) {
    return (
      <Notice tone="warning" title="Provider connection required">
        {LIVE_PROVIDER_REQUIRED_MESSAGE}
      </Notice>
    );
  }

  const account = accounts.find((a) => a.currency === currency);
  if (!account) return <Notice title="Preparing your currency account details"><Button size="sm" variant="outline" onClick={refresh}>Refresh</Button></Notice>;

  return (
    <div key={currency} className="animate-page-in space-y-3">
      <div className="surface-inverse rounded-2xl bg-balance p-5 text-inverse-foreground shadow-elevated">
        <div className="flex items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2 text-xs font-medium text-inverse-muted">
            <Landmark className="size-3.5 shrink-0" />
            <span className="truncate">{account.bankName}</span>
          </p>
          <span className="shrink-0 rounded-full bg-warning px-2 py-0.5 font-mono text-[10px] font-semibold text-warning-foreground uppercase">
            {currency} · Test
          </span>
        </div>
        <Field label="Account number" value={formatAccountNumber(account.accountNumber)} copy={account.accountNumber} big />
        {account.routingLabel && account.routingCode && (
          <Field label={account.routingLabel} value={account.routingCode} copy={account.routingCode} />
        )}
        <div className="mt-4 border-t border-inverse-foreground/10 pt-3">
          <p className="font-mono text-[10px] tracking-wider text-inverse-muted uppercase">Account name</p>
          <p className="mt-0.5 truncate text-sm font-semibold">{account.accountName}</p>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">{emailConfirmation(emailStatus).text}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="h-auto min-h-9 flex-1 whitespace-normal py-2" onClick={() => setSimOpen(true)}>
          <FlaskConical className="size-4" /> Simulate Incoming Deposit
        </Button>
        <Button variant="outline" asChild>
          <Link to="/convert" search={{ from: currency }} onClick={onNavigate}>
            <ArrowLeftRight className="size-4" /> Convert
          </Link>
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">Test details only — no real bank will accept these.</p>

      <SimulateDepositDialog open={simOpen} onOpenChange={setSimOpen} currency={currency} />
    </div>
  );
}

function Field({ label, value, copy, big }: { label: string; value: string; copy: string; big?: boolean }) {
  const [copied, setCopied] = useState(false);
  async function onCopy() {
    try {
      await navigator.clipboard.writeText(copy);
      setCopied(true);
      toast.success(`${label} copied`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy — select and copy it instead.");
    }
  }
  return (
    <div className="mt-4 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="font-mono text-[10px] tracking-wider text-inverse-muted uppercase">{label}</p>
        <p className={cn("mt-0.5 break-all font-mono font-semibold tabular", big ? "text-xl" : "text-sm")}>{value}</p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        type="button"
        onClick={onCopy}
        aria-label={`Copy ${label}`}
        className={cn(
          "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
          copied ? "bg-success text-success-foreground" : "bg-inverse-foreground/10 hover:bg-inverse-foreground/20",
        )}
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}
