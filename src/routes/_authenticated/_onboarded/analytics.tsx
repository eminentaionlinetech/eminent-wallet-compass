import { createFileRoute } from "@tanstack/react-router";

import { PageHeader, SectionCard } from "@/components/shell/PageHeader";
import { Placeholder, PlaceholderBars } from "@/components/shell/Placeholder";

export const Route = createFileRoute("/_authenticated/_onboarded/analytics")({
  head: () => ({
    meta: [
      { title: "Analytics · Eminent Wallet" },
      { name: "description", content: "Understand your income, spending and trends over time." },
      { property: "og:title", content: "Analytics · Eminent Wallet" },
      { property: "og:description", content: "Understand your income, spending and trends over time." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Analytics,
});

const KPIS = ["Money in", "Money out", "Net flow"];
const BARS = [35, 52, 44, 70, 58, 82, 64, 48, 76, 90, 62, 72];
const CATEGORIES = ["Transfers", "Shopping", "Bills", "Food & drink"];

function Analytics() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Insights" title="Analytics" description="Income, spending and trends." />

      <div className="grid gap-4 sm:grid-cols-3" aria-busy="true">
        {KPIS.map((k) => (
          <SectionCard key={k}>
            <p className="text-xs font-medium text-muted-foreground">{k}</p>
            <Placeholder className="mt-3 h-7 w-28" />
            <Placeholder className="mt-2 h-3 w-16" />
          </SectionCard>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard
          title="Cash flow"
          className="lg:col-span-2"
          action={<span className="text-xs text-muted-foreground">12 months</span>}
        >
          <div aria-busy="true">
            <span className="sr-only">Loading chart</span>
            <PlaceholderBars heights={BARS} className="h-56" />
            <div className="mt-3 flex justify-between font-mono text-[10px] text-muted-foreground">
              <span>Jan</span>
              <span>Jun</span>
              <span>Dec</span>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="By category">
          <ul aria-busy="true" className="space-y-4">
            {CATEGORIES.map((c, i) => (
              <li key={c}>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-foreground">{c}</span>
                  <Placeholder className="h-3 w-10" />
                </div>
                <Placeholder className="mt-2 h-2 rounded-full" style={{ width: `${85 - i * 17}%` }} />
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>
    </div>
  );
}
