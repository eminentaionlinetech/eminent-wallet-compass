import { useServerFn } from "@tanstack/react-start";
import { Copy, Landmark, Loader2, PlugZap } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { LockedFeature } from "@/components/kyc/LockedFeature";
import { Placeholder } from "@/components/shell/Placeholder";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { isUnlocked } from "@/lib/kyc";
import { generateAccountNumber } from "@/lib/kyc.functions";
import { useKyc } from "@/lib/kyc-queries";

import { Notice } from "./parts";

type Account = { accountNumber: string; bankName: string; accountName: string };

export function ReceiveFlow({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const { tier, mode, isPending } = useKyc();
  const generate = useServerFn(generateAccountNumber);
  const [busy, setBusy] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);
  const [notice, setNotice] = useState<"provider_required" | "kyc_required" | "error" | null>(null);
  const live = mode === "live";

  async function run() {
    setBusy(true);
    setNotice(null);
    try {
      const res = await generate({ data: { environment: mode } });
      if (res.outcome === "generated") setAccount(res);
      else setNotice(res.outcome);
    } catch {
      setNotice("error");
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Couldn't copy — select and copy it instead.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border p-4">
        <p className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">Wallet ID</p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <p className="truncate text-sm font-semibold text-foreground">{user?.email}</p>
          {user?.email && (
            <Button size="sm" variant="ghost" onClick={() => copy(user.email!, "Wallet ID")}>
              <Copy className="size-3.5" />
              Copy
            </Button>
          )}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Other Eminent Wallet users can send to this email.</p>
      </div>

      {isPending ? (
        <Placeholder className="h-28 w-full rounded-xl" />
      ) : !isUnlocked("account_number", tier) ? (
        <LockedFeature feature="account_number" tier={tier} live={live} onNavigate={onClose} compact />
      ) : account ? (
        <div className="animate-page-in rounded-xl border border-success/40 bg-success-soft/50 p-4">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">Account number</p>
            <span className="rounded-full bg-warning px-2 py-0.5 font-mono text-[10px] font-semibold text-warning-foreground uppercase">
              Test only
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-3">
            <p className="font-mono text-2xl font-semibold tracking-wider text-foreground tabular">{account.accountNumber}</p>
            <Button size="sm" variant="ghost" onClick={() => copy(account.accountNumber, "Account number")}>
              <Copy className="size-3.5" />
              Copy
            </Button>
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
            <div>
              <dt className="text-muted-foreground">Bank</dt>
              <dd className="font-medium text-foreground">{account.bankName}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Account name</dt>
              <dd className="font-medium text-foreground">{account.accountName}</dd>
            </div>
          </dl>
          <p className="mt-3 text-[11px] text-muted-foreground">This is a sandbox number. It can't receive real money.</p>
        </div>
      ) : (
        <div className="rounded-xl border p-4">
          <div className="flex gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted">
              <Landmark className="size-[18px]" />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">Get a dedicated account number</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                People can pay you by bank transfer into your Eminent Wallet.
              </p>
            </div>
          </div>
          {notice === "provider_required" && (
            <div className="mt-3">
              <Notice tone="warning" title="Provider connection required">
                Account numbers in Live mode come from a banking partner, and none is connected yet. No account was created.
              </Notice>
            </div>
          )}
          {notice === "kyc_required" && (
            <div className="mt-3">
              <Notice tone="danger" title="Verification required">Reach Tier 1 to generate an account number.</Notice>
            </div>
          )}
          {notice === "error" && (
            <div className="mt-3">
              <Notice tone="danger" title="Something went wrong">We couldn't generate an account number. Please try again.</Notice>
            </div>
          )}
          <Button className="mt-4 w-full" onClick={run} disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <PlugZap className="size-4" />}
            Generate Account Number
          </Button>
        </div>
      )}

      <div className="flex justify-end">
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
