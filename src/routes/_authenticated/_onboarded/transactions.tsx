import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { PageHeader, SectionCard } from "@/components/shell/PageHeader";
import { PlaceholderRow } from "@/components/shell/Placeholder";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_onboarded/transactions")({
  head: () => ({
    meta: [
      { title: "Transactions · Eminent Wallet" },
      { name: "description", content: "Every payment in and out of your Eminent Wallet." },
      { property: "og:title", content: "Transactions · Eminent Wallet" },
      { property: "og:description", content: "Every payment in and out of your Eminent Wallet." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Transactions,
});

const FILTERS = ["All", "Incoming", "Outgoing", "Pending"] as const;

function Transactions() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="History"
        title="Transactions"
        description="Every payment in and out of your wallet."
      />

      <div role="tablist" aria-label="Filter transactions" className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f}
            role="tab"
            type="button"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={cn(
              "shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors duration-200",
              filter === f
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {(["Today", "Earlier this week"] as const).map((group, gi) => (
        <SectionCard key={group} title={group}>
          <div key={filter} aria-busy="true" className="animate-page-in divide-y">
            <span className="sr-only">Loading {filter.toLowerCase()} transactions</span>
            {Array.from({ length: gi === 0 ? 3 : 5 }).map((_, i) => (
              <PlaceholderRow key={i} />
            ))}
          </div>
        </SectionCard>
      ))}
    </div>
  );
}
