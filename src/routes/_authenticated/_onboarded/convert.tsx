import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDownUp, CheckCircle2, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { z } from "zod";

import { LockedFeature } from "@/components/kyc/LockedFeature";
import { PageHeader, SectionCard } from "@/components/shell/PageHeader";
import { Placeholder } from "@/components/shell/Placeholder";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice, SummaryRow } from "@/components/wallet/flows/parts";
import { useApp } from "@/lib/app-context";
import { useAuth } from "@/lib/auth";
import { invalidateMoney } from "@/lib/currency-accounts";
import { FX_SWAP_FEE_BPS, swapQuote, WALLET_CURRENCIES, type WalletCurrency } from "@/lib/fx";
import { convertFunds } from "@/lib/fx.functions";
import { isUnlocked } from "@/lib/kyc";
import { useKyc } from "@/lib/kyc-queries";
import { parseAmount } from "@/lib/payments";
import { cn } from "@/lib/utils";
import { balanceFor, balancesQueryOptions, formatMoney } from "@/lib/wallet";

const search = z.object({ from: z.enum(WALLET_CURRENCIES).optional() });

export const Route = createFileRoute("/_authenticated/_onboarded/convert")({
  validateSearch: (s) => search.parse(s),
  head: () => ({
    meta: [
      { title: "Convert / FX Swap · Eminent Wallet" },
      { name: "description", content: "Swap funds between your USD, NGN, GBP and GHS wallets." },
      { property: "og:title", content: "Convert / FX Swap · Eminent Wallet" },
      { property: "og:description", content: "Swap funds between your USD, NGN, GBP and GHS wallets." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ConvertPage,
});

const fmtRate = (r: number) => (r >= 1 ? r.toLocaleString("en-US", { maximumFractionDigits: 4 }) : r.toPrecision(4));

function ConvertPage() {
  const initial = Route.useSearch().from ?? "USD";
  const { mode } = useApp();
  const { user } = useAuth();
  const qc = useQueryClient();
  const { tier, isPending: kycPending } = useKyc();
  const run = useServerFn(convertFunds);
  const [from, setFrom] = useState<WalletCurrency>(initial);
  const [to, setTo] = useState<WalletCurrency>(initial === "NGN" ? "USD" : "NGN");
  const [raw, setRaw] = useState("");
  const [busy, setBusy] = useState(false);
  const requestKey = useRef<{ fingerprint: string; key: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ reference: string; text: string } | null>(null);
  const live = mode === "live";

  const { data: rows, isPending } = useQuery({ ...balancesQueryOptions(user?.id ?? "", mode), enabled: !!user });
  const fromBal = balanceFor(rows, from).available_minor;
  const toBal = balanceFor(rows, to).available_minor;
  const amountMinor = parseAmount(raw);
  const q = amountMinor ? swapQuote(from, to, amountMinor) : null;
  const unit = swapQuote(from, to, 100);
  const short = !!q && q.totalMinor > fromBal;
  const tooSmall = !!q && q.destAmountMinor < 1;

  function pickFrom(c: WalletCurrency) {
    if (c === to) setTo(from);
    setFrom(c);
    setDone(null);
  }
  function pickTo(c: WalletCurrency) {
    if (c === from) setFrom(to);
    setTo(c);
    setDone(null);
  }

  async function submit() {
    if (!q || tooSmall) return;
    const fingerprint = JSON.stringify([mode, from, to, q.amountMinor]);
    if (requestKey.current?.fingerprint !== fingerprint) requestKey.current = { fingerprint, key: crypto.randomUUID() };
    const idempotencyKey = requestKey.current.key;
    setBusy(true);
    setError(null);
    try {
      const res = await run({ data: { from, to, amountMinor: q.amountMinor, environment: mode, idempotencyKey } });
      if (res.outcome === "completed") {
        requestKey.current = null;
        invalidateMoney(qc, user?.id, mode);
        setDone({ reference: res.reference ?? "", text: `${formatMoney(q.totalMinor, from)} → ${formatMoney(q.destAmountMinor, to)}` });
        setRaw("");
      } else if (res.outcome === "insufficient_funds") setError(`Not enough in your ${from} wallet.`);
      else if (res.outcome === "provider_required") setError("Live swaps need an FX provider connection, which isn't set up yet. No money was moved.");
      else if (res.outcome === "kyc_required") setError("Convert unlocks at Tier 2 · Full Verified.");
      else setError("The swap didn't go through. No money was moved.");
    } catch {
      setError("We could not confirm the swap. Check history or retry safely with the same amount.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader eyebrow="Wallets" title="Convert / FX Swap" description="Move money between your USD, NGN, GBP and GHS wallets." />

      {kycPending ? (
        <Placeholder className="h-72 w-full rounded-2xl" />
      ) : !isUnlocked("fx_swap", tier) ? (
        <LockedFeature feature="fx_swap" tier={tier} live={live} />
      ) : (
        <SectionCard title="Swap">
          <div className="space-y-4">
            {live && (
              <Notice tone="warning" title="Provider connection required">
                Live currency swaps need a connected FX provider. You can preview rates, but nothing will be converted.
              </Notice>
            )}

            <WalletPicker label="From" value={from} onChange={pickFrom} balance={isPending ? null : fromBal} />
            <div className="space-y-1.5">
              <Label htmlFor="swap-amount">Amount ({from})</Label>
              <Input id="swap-amount" inputMode="decimal" placeholder="0.00" value={raw} onChange={(e) => { setRaw(e.target.value); setDone(null); }} className="h-12 font-mono text-lg" />
              <Button variant="link" size="sm" type="button" className="text-xs font-semibold text-muted-foreground hover:text-foreground" onClick={() => setRaw((fromBal / 100).toFixed(2))}>
                Use full balance · {formatMoney(fromBal, from)}
              </Button>
            </div>

            <div className="flex justify-center">
              <Button type="button" variant="outline" size="icon" aria-label="Swap direction" title="Swap direction" onClick={() => { setFrom(to); setTo(from); setDone(null); }}>
                <ArrowDownUp className="size-4" />
              </Button>
            </div>

            <WalletPicker label="To" value={to} onChange={pickTo} balance={isPending ? null : toBal} />

            <dl className="divide-y rounded-xl border px-4">
              <SummaryRow label="Exchange rate" value={`1 ${from} = ${fmtRate(unit.fxRate)} ${to}`} sub="Indicative Test rate — not a live quote" />
              <SummaryRow label="Fee" value={q ? formatMoney(q.feeMinor, from) : "—"} sub={FX_SWAP_FEE_BPS === 0 ? "No fee" : `${FX_SWAP_FEE_BPS / 100}%`} />
              <SummaryRow label="You pay" value={q ? formatMoney(q.totalMinor, from) : "—"} />
              <SummaryRow strong label="You get" value={q ? formatMoney(q.destAmountMinor, to) : "—"} />
              {q && !short && (
                <SummaryRow
                  label="Balances after"
                  value={`${formatMoney(fromBal - q.totalMinor, from)} · ${formatMoney(toBal + q.destAmountMinor, to)}`}
                />
              )}
            </dl>

            {tooSmall && <Notice tone="warning" title="Amount is too small for the destination currency" />}
            {short && <Notice tone="danger" title={`Not enough in your ${from} wallet`} />}
            {error && <Notice tone="danger" title={error} />}
            {done && (
              <div role="status" className="flex gap-3 rounded-xl border border-success/40 bg-success-soft p-3.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                <div className="text-sm">
                  <p className="break-words font-semibold text-foreground">Converted {done.text}</p>
                  <p className="font-mono text-xs text-muted-foreground">{done.reference} · Test funds</p>
                  <Link to="/transactions" search={{}} className="text-xs font-semibold underline">View in history</Link>
                </div>
              </div>
            )}

            <Button className="h-12 w-full" disabled={!q || tooSmall || short || busy || live} onClick={submit}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {live ? "FX provider required" : q ? `Convert to ${formatMoney(q.destAmountMinor, to)}` : "Enter an amount"}
            </Button>
          </div>
        </SectionCard>
      )}
    </div>
  );
}

function WalletPicker({ label, value, onChange, balance }: { label: string; value: WalletCurrency; onChange: (c: WalletCurrency) => void; balance: number | null }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{label}</span>
        <span className="font-mono text-xs text-muted-foreground">
          {balance === null ? "…" : `Balance ${formatMoney(balance, value)}`}
        </span>
      </div>
      <div role="radiogroup" aria-label={`${label} wallet`} className="grid grid-cols-4 gap-2">
        {WALLET_CURRENCIES.map((c) => (
          <Button
            variant="ghost"
            key={c}
            type="button"
            role="radio"
            aria-checked={c === value}
            onClick={() => onChange(c)}
            className={cn(
              "rounded-xl border px-1 py-2.5 font-mono text-xs font-semibold transition-colors",
              c === value ? "border-foreground bg-foreground text-background" : "hover:bg-muted",
            )}
          >
            {c}
          </Button>
        ))}
      </div>
    </div>
  );
}
