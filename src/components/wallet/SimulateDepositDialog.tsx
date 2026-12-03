import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FlaskConical, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/wallet/flows/parts";
import { useApp } from "@/lib/app-context";
import { useAuth } from "@/lib/auth";
import { invalidateMoney } from "@/lib/currency-accounts";
import { TEST_DEPOSIT_PRESETS, WALLET_CURRENCIES, type WalletCurrency } from "@/lib/fx";
import { simulateTestDeposit } from "@/lib/fx.functions";
import { parseAmount } from "@/lib/payments";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/wallet";

/** Test mode only: pretend a bank transfer arrived in one of your currency accounts. */
export function SimulateDepositDialog({
  open,
  onOpenChange,
  currency: initial,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currency: WalletCurrency;
}) {
  const { mode } = useApp();
  const { user } = useAuth();
  const qc = useQueryClient();
  const run = useServerFn(simulateTestDeposit);
  const [currency, setCurrency] = useState<WalletCurrency>(initial);
  const [raw, setRaw] = useState("");
  const [payer, setPayer] = useState("");
  const [busy, setBusy] = useState(false);
  const requestKey = useRef<{ fingerprint: string; key: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setCurrency(initial);
      setRaw("");
      setError(null);
    }
  }, [open, initial]);

  const amountMinor = parseAmount(raw);

  async function submit() {
    if (!amountMinor) return setError("Enter an amount above zero.");
    const fingerprint = JSON.stringify([mode, currency, amountMinor, payer.trim()]);
    if (requestKey.current?.fingerprint !== fingerprint) requestKey.current = { fingerprint, key: crypto.randomUUID() };
    const idempotencyKey = requestKey.current.key;
    setBusy(true);
    setError(null);
    try {
      const res = await run({
        data: { environment: mode, currency, amountMinor, payer: payer.trim(), idempotencyKey },
      });
      if (res.outcome === "completed") {
        requestKey.current = null;
        invalidateMoney(qc, user?.id, mode);
        toast.success(`${formatMoney(amountMinor, currency)} received in your ${currency} wallet`, { description: res.reference });
        onOpenChange(false);
      } else if (res.outcome === "live_blocked") setError("Simulated deposits only work in Test mode.");
      else if (res.outcome === "no_account") setError(`Your ${currency} account details aren't ready yet.`);
      else setError("The test deposit didn't go through. Please try again.");
    } catch {
      setError("We could not confirm the deposit. Check history or retry safely with the same amount.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <FlaskConical className="size-4" /> Simulate incoming deposit
          </DialogTitle>
          <DialogDescription>Test money only — a pretend bank transfer into your account. Nothing real moves.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div role="radiogroup" aria-label="Wallet to credit" className="grid grid-cols-4 gap-2">
            {WALLET_CURRENCIES.map((c) => (
              <Button
                variant="ghost"
                key={c}
                type="button"
                role="radio"
                aria-checked={c === currency}
                onClick={() => setCurrency(c)}
                className={cn(
                  "rounded-xl border px-1 py-2 font-mono text-xs font-semibold transition-colors",
                  c === currency ? "border-foreground bg-foreground text-background" : "hover:bg-muted",
                )}
              >
                {c}
              </Button>
            ))}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sim-amount">Amount ({currency})</Label>
            <Input id="sim-amount" inputMode="decimal" placeholder="0.00" value={raw} onChange={(e) => setRaw(e.target.value)} className="font-mono" />
            <div className="flex flex-wrap gap-2 pt-1">
              {TEST_DEPOSIT_PRESETS[currency].map((p) => (
                <Button variant="outline" size="sm" key={p} type="button" onClick={() => setRaw(String(p))} className="rounded-full border px-3 py-1 font-mono text-[11px] hover:bg-muted">
                  {formatMoney(p * 100, currency)}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sim-payer">Sender name (optional)</Label>
            <Input id="sim-payer" maxLength={80} placeholder="Sandbox payer" value={payer} onChange={(e) => setPayer(e.target.value)} />
          </div>

          {error && <Notice tone="danger" title={error} />}

          <Button className="w-full" onClick={submit} disabled={busy || !amountMinor}>
            {busy && <Loader2 className="size-4 animate-spin" />}
            {amountMinor ? `Receive ${formatMoney(amountMinor, currency)}` : "Enter an amount"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
