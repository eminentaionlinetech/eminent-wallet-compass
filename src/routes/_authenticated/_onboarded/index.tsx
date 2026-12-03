import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight, ChevronRight, Clock, Lock, ReceiptText, ShieldCheck } from "lucide-react";
import { useState } from "react";

import { TierBadge } from "@/components/kyc/TierBadge";
import { PageHeader, SectionCard } from "@/components/shell/PageHeader";
import { Placeholder, PlaceholderRow } from "@/components/shell/Placeholder";
import { ReceiptDialog } from "@/components/transactions/ReceiptDialog";
import { TransactionItem } from "@/components/transactions/TransactionItem";
import { CurrencySelector } from "@/components/wallet/CurrencySelector";
import { ProvisioningBanner } from "@/components/wallet/ProvisioningBanner";
import { CurrencyAccountCard } from "@/components/wallet/CurrencyAccountCard";
import { WALLET_ACTIONS, type WalletActionId } from "@/components/wallet/wallet-actions";
import { WalletActionPanel } from "@/components/wallet/WalletActionPanel";
import { useApp } from "@/lib/app-context";
import { useAuth } from "@/lib/auth";
import { isUnlocked, TIER_LABELS } from "@/lib/kyc";
import { useKyc } from "@/lib/kyc-queries";
import { isWalletCurrency, WALLET_CURRENCIES, type WalletCurrency } from "@/lib/fx";
import { transactionsQueryOptions, type TransactionRow } from "@/lib/transactions";
import { balanceFor, balancesQueryOptions, CURRENCIES, formatMoney } from "@/lib/wallet";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_onboarded/")({
  head: () => ({
    meta: [
      { title: "Dashboard · Eminent Wallet" },
      { name: "description", content: "Your Eminent Wallet balances, transactions and security alerts at a glance." },
      { property: "og:title", content: "Dashboard · Eminent Wallet" },
      { property: "og:description", content: "Your Eminent Wallet balances, transactions and security alerts at a glance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { mode } = useApp();
  const { user } = useAuth();
  const [currency, setCurrency] = useState<WalletCurrency>("USD");
  const [openAction, setOpenAction] = useState<WalletActionId | null>(null);

  const { data: rows, isPending, isError } = useQuery({
    ...balancesQueryOptions(user?.id ?? "", mode),
    enabled: !!user,
  });
  const { data: txs, isPending: txPending } = useQuery({
    ...transactionsQueryOptions(user?.id ?? "", mode),
    enabled: !!user,
  });
  const recent = (txs ?? []).slice(0, 5);
  const [receipt, setReceipt] = useState<TransactionRow | null>(null);
  const balance = balanceFor(rows, currency);
  const currencyName = CURRENCIES.find((c) => c.code === currency)?.name;
  const live = mode === "live";
  const { tier, isPending: kycPending } = useKyc();
  const lockedOf = (id: WalletActionId) =>
    !kycPending && (id === "send" || id === "withdraw") && !isUnlocked(id, tier);

  const stats = [
    { label: "Pending", value: balance.pending_minor, icon: Clock },
    { label: "Total received", value: balance.total_received_minor, icon: ArrowDownLeft },
    { label: "Total sent", value: balance.total_sent_minor, icon: ArrowUpRight },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="Your wallet at a glance."
        actions={
          kycPending ? (
            <Placeholder className="h-7 w-44 rounded-full" />
          ) : (
            <Link to="/verify" aria-label={`KYC Tier ${tier}, ${TIER_LABELS[tier]}. Open verification`} className="self-start sm:self-auto">
              <TierBadge tier={tier} />
            </Link>
          )
        }
      />

      {!kycPending && tier === 0 && (
        <Link
          to="/verify"
          className="group flex animate-page-in items-center gap-3 rounded-2xl border border-warning/60 bg-warning/15 p-4 transition-colors hover:bg-warning/25"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-warning text-warning-foreground">
            <Lock className="size-[18px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground">Verify ID and face to reach Tier 2</span>
            <span className="block text-xs text-foreground/70">
              Send Money, Withdraw and your bank account number are locked until your identity is verified
              {live ? " in Live mode." : ". In Test mode you can simulate it."}
            </span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-foreground/60 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}

      <ProvisioningBanner />

      <section
        aria-labelledby="balance-heading"
        aria-busy={isPending}
        className="surface-inverse relative overflow-hidden rounded-3xl bg-balance p-5 text-inverse-foreground shadow-elevated md:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CurrencySelector value={currency} onChange={(c) => isWalletCurrency(c) && setCurrency(c)} codes={WALLET_CURRENCIES} />
          <span
            className={cn(
              "rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider uppercase",
              live ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground",
            )}
          >
            {live ? "Live funds" : "Test funds"}
          </span>
        </div>

        <div className="mt-7">
          <p id="balance-heading" className="text-xs font-medium tracking-wide text-inverse-muted">
            Available balance · {currencyName}
          </p>
          {isPending ? (
            <Placeholder className="mt-3 h-10 w-52 md:h-12 md:w-72" />
          ) : (
            <p
              key={`${currency}-${mode}`}
              className="mt-2 animate-page-in font-display text-4xl font-semibold tracking-tight tabular md:text-5xl"
            >
              {formatMoney(balance.available_minor, currency)}
            </p>
          )}
          {isError && (
            <p role="alert" className="mt-2 text-xs text-inverse-muted">
              We couldn't load your balance. Please refresh the page.
            </p>
          )}
        </div>

        <dl className="mt-6 grid grid-cols-3 gap-2 border-t border-inverse-foreground/10 pt-5 md:gap-6">
          {stats.map((s) => (
            <div key={s.label} className="min-w-0">
              <dt className="flex items-center gap-1.5 text-[11px] font-medium text-inverse-muted">
                <s.icon className="size-3.5 shrink-0" />
                <span className="truncate">{s.label}</span>
              </dt>
              <dd className="mt-1.5 truncate font-mono text-sm font-semibold tabular md:text-base">
                {isPending ? <Placeholder className="h-4 w-20" /> : formatMoney(s.value, currency)}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 grid grid-cols-4 gap-2 md:max-w-xl md:gap-3">
          {WALLET_ACTIONS.map((a) => {
            const locked = lockedOf(a.id);
            return (
            <button
              key={a.id}
              type="button"
              onClick={() => setOpenAction(a.id)}
              aria-haspopup="dialog"
              aria-label={locked ? `${a.label} (locked until Tier 1)` : undefined}
              className="group flex flex-col items-center gap-2 rounded-2xl bg-inverse-foreground/[0.06] px-1 py-3 text-[11px] font-semibold text-inverse-foreground/85 transition-colors duration-200 hover:bg-inverse-foreground/[0.12] hover:text-inverse-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span className="relative flex size-10 items-center justify-center rounded-full bg-inverse-foreground/10 transition-colors duration-200 group-hover:bg-success group-hover:text-success-foreground">
                <a.icon className={cn("size-[18px]", locked && "opacity-50")} />
                {locked && (
                  <span className="absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full border-2 border-inverse bg-warning text-warning-foreground">
                    <Lock className="size-2.5" />
                  </span>
                )}
              </span>
              <span className="text-center leading-tight">{a.label}</span>
            </button>
            );
          })}
        </div>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <SectionCard
          title="Recent transactions"
          className="min-w-0 lg:col-span-2"
          action={
            <Link to="/transactions" className="text-xs font-semibold text-muted-foreground hover:text-foreground">
              View all
            </Link>
          }
        >
          {txPending ? (
            <div aria-busy="true" className="divide-y">
              {Array.from({ length: 3 }).map((_, i) => (
                <PlaceholderRow key={i} />
              ))}
            </div>
          ) : recent.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title="No transactions yet"
              body="Deposits, transfers and withdrawals will appear here as soon as they happen."
            />
          ) : (
            <ul className="divide-y">
              {recent.map((tx) => (
                <li key={tx.id}>
                  <TransactionItem tx={tx} onOpen={setReceipt} />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <div className="min-w-0 space-y-4">
          <SectionCard
            title={`${currency} account details`}
            action={
              <Link to="/convert" search={{ from: currency }} className="text-xs font-semibold text-muted-foreground hover:text-foreground">
                Convert
              </Link>
            }
          >
            <CurrencyAccountCard currency={currency} />
          </SectionCard>

          <SectionCard
            title="Security alerts"
            action={<span className="text-xs font-semibold text-success">All clear</span>}
          >
            <EmptyState
              icon={ShieldCheck}
              tone="success"
              title="No security alerts"
              body="We'll flag new sign-ins, device changes and unusual transfers here."
              rows={2}
            />
          </SectionCard>
        </div>
      </div>

      <ReceiptDialog tx={receipt} onOpenChange={(open) => !open && setReceipt(null)} />

      <WalletActionPanel
        action={WALLET_ACTIONS.find((a) => a.id === openAction) ?? null}
        currency={currency}
        onOpenChange={(open) => !open && setOpenAction(null)}
      />
    </div>
  );
}

/** Ghosted rows with an explanation, shown until real items arrive. */
function EmptyState({
  icon: Icon,
  title,
  body,
  tone = "muted",
  rows = 3,
}: {
  icon: typeof ReceiptText;
  title: string;
  body: string;
  tone?: "muted" | "success";
  rows?: number;
}) {
  return (
    <div className="relative">
      <div aria-hidden className="divide-y divide-dashed opacity-60">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 py-3">
            <div className="size-9 shrink-0 rounded-full border border-dashed" />
            <div className="flex-1 space-y-1.5">
              <div className="h-2.5 w-2/5 rounded-full bg-muted" />
              <div className="h-2 w-1/4 rounded-full bg-muted" />
            </div>
            <div className="h-2.5 w-14 rounded-full bg-muted" />
          </div>
        ))}
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-card/70 px-6 text-center backdrop-blur-[1px]">
        <span
          className={cn(
            "flex size-10 items-center justify-center rounded-full",
            tone === "success" ? "bg-success-soft text-success" : "bg-muted text-muted-foreground",
          )}
        >
          <Icon className="size-[18px]" />
        </span>
        <p className="mt-2.5 text-sm font-semibold text-foreground">{title}</p>
        <p className="mt-0.5 max-w-xs text-xs text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}
