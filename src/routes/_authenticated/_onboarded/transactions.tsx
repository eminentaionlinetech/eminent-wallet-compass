import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ReceiptText, Search, X } from "lucide-react";
import { useMemo, useState } from "react";

import { PageHeader, SectionCard } from "@/components/shell/PageHeader";
import { PlaceholderRow } from "@/components/shell/Placeholder";
import { ReceiptDialog } from "@/components/transactions/ReceiptDialog";
import { TransactionItem } from "@/components/transactions/TransactionItem";
import { useApp } from "@/lib/app-context";
import { useAuth } from "@/lib/auth";
import {
  groupByDay,
  isTxFilter,
  matchesFilter,
  matchesSearch,
  transactionsQueryOptions,
  TX_FILTERS,
  type TransactionRow,
  type TxFilter,
} from "@/lib/transactions";
import { cn } from "@/lib/utils";

type TxSearch = { q?: string | undefined; filter?: TxFilter | undefined };

export const Route = createFileRoute("/_authenticated/_onboarded/transactions")({
  validateSearch: (search: Record<string, unknown>): TxSearch => ({
    q: typeof search["q"] === "string" && search["q"].trim() ? search["q"].slice(0, 100) : undefined,
    filter: isTxFilter(search["filter"]) && search["filter"] !== "all" ? search["filter"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Transactions · Eminent Wallet" },
      { name: "description", content: "Search every payment in and out of your Eminent Wallet and open digital receipts." },
      { property: "og:title", content: "Transactions · Eminent Wallet" },
      { property: "og:description", content: "Search every payment in and out of your Eminent Wallet and open digital receipts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Transactions,
});

const EMPTY_COPY: Record<TxFilter, string> = {
  all: "Deposits, transfers and withdrawals will appear here as soon as you make them.",
  sent: "Money you send to people or bank accounts will appear here.",
  received: "Payments other Eminent Wallet users send to you will appear here.",
  deposits: "Money you add to your wallet will appear here.",
  withdrawals: "Cash-outs to your bank account will appear here.",
  failed: "Good news — none of your transactions have failed.",
};

function Transactions() {
  const { mode } = useApp();
  const { user } = useAuth();
  const { q = "", filter = "all" } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const [draft, setDraft] = useState(q);
  const [selected, setSelected] = useState<TransactionRow | null>(null);

  const { data, isPending, isError, refetch } = useQuery({
    ...transactionsQueryOptions(user?.id ?? "", mode),
    enabled: !!user,
  });

  const counts = useMemo(() => {
    const searched = (data ?? []).filter((tx) => matchesSearch(tx, q));
    return Object.fromEntries(TX_FILTERS.map((f) => [f.id, searched.filter((tx) => matchesFilter(tx, f.id)).length]));
  }, [data, q]);

  const visible = useMemo(
    () => (data ?? []).filter((tx) => matchesFilter(tx, filter) && matchesSearch(tx, q)),
    [data, filter, q],
  );
  const groups = groupByDay(visible);

  const setSearch = (value: string) => {
    setDraft(value);
    void navigate({ search: (prev) => ({ ...prev, q: value.trim() ? value : undefined }), replace: true });
  };
  const setFilter = (id: TxFilter) =>
    void navigate({ search: (prev) => ({ ...prev, filter: id === "all" ? undefined : id }), replace: true });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={mode === "live" ? "History · Live" : "History · Test"}
        title="Transactions"
        description="Search every payment in and out of your wallet. Tap one for its receipt."
      />

      <div className="space-y-3">
        <label className="relative block">
          <span className="sr-only">Search transactions</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={draft}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, reference, bank, amount…"
            maxLength={100}
            className="h-11 w-full rounded-xl border bg-card pr-10 pl-10 text-sm text-foreground shadow-card outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
          />
          {draft && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </label>

        <div role="tablist" aria-label="Filter transactions" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {TX_FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setFilter(f.id)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors duration-200",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {f.label}
                {data && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 font-mono text-[10px] tabular",
                      active ? "bg-primary-foreground/15" : "bg-muted",
                    )}
                  >
                    {counts[f.id]}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {isPending ? (
        <SectionCard title="Loading">
          <div aria-busy="true" className="divide-y">
            <span className="sr-only">Loading transactions</span>
            {Array.from({ length: 5 }).map((_, i) => (
              <PlaceholderRow key={i} />
            ))}
          </div>
        </SectionCard>
      ) : isError ? (
        <SectionCard>
          <div role="alert" className="py-8 text-center">
            <p className="text-sm font-semibold text-foreground">We couldn't load your transactions</p>
            <button type="button" onClick={() => refetch()} className="mt-3 text-sm font-semibold text-success hover:underline">
              Try again
            </button>
          </div>
        </SectionCard>
      ) : groups.length === 0 ? (
        <SectionCard>
          <div className="flex flex-col items-center py-10 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <ReceiptText className="size-5" />
            </span>
            <p className="mt-3 text-sm font-semibold text-foreground">
              {q ? `No results for “${q}”` : "Nothing here yet"}
            </p>
            <p className="mt-1 max-w-xs text-xs text-muted-foreground">
              {q ? "Try a different name, reference or amount, or clear the search." : EMPTY_COPY[filter]}
            </p>
          </div>
        </SectionCard>
      ) : (
        <div key={`${filter}-${mode}`} className="animate-page-in space-y-4">
          {groups.map((g) => (
            <SectionCard key={g.label} title={g.label}>
              <ul className="divide-y">
                {g.items.map((tx) => (
                  <li key={tx.id}>
                    <TransactionItem tx={tx} onOpen={setSelected} />
                  </li>
                ))}
              </ul>
            </SectionCard>
          ))}
        </div>
      )}

      <ReceiptDialog tx={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </div>
  );
}
