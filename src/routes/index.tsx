import { createFileRoute } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight, Plus, Repeat, ShieldCheck, Wifi } from "lucide-react";

import { PageHeader, SectionCard } from "@/components/shell/PageHeader";
import { Placeholder, PlaceholderRow } from "@/components/shell/Placeholder";
import { useApp } from "@/lib/app-context";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard · Eminent Wallet" },
      { name: "description", content: "Your Eminent Wallet balance, activity and security at a glance." },
      { property: "og:title", content: "Dashboard · Eminent Wallet" },
      { property: "og:description", content: "Your Eminent Wallet balance, activity and security at a glance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

const ACTIONS = [
  { label: "Send", icon: ArrowUpRight },
  { label: "Receive", icon: ArrowDownLeft },
  { label: "Top up", icon: Plus },
  { label: "Exchange", icon: Repeat },
];

function Dashboard() {
  const { mode } = useApp();

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Overview" title="Dashboard" description="Your wallet at a glance." />

      <section
        aria-busy="true"
        className="surface-inverse relative overflow-hidden rounded-3xl bg-balance p-6 text-inverse-foreground shadow-elevated md:p-8"
      >
        <span className="sr-only">Loading balance</span>
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium tracking-wide text-inverse-muted">Total balance</p>
            <Placeholder className="mt-3 h-10 w-48 md:h-12 md:w-64" />
            <Placeholder className="mt-3 h-3.5 w-28" />
          </div>
          <span
            className={cn(
              "rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider uppercase",
              mode === "live" ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground",
            )}
          >
            {mode === "live" ? "Live funds" : "Test funds"}
          </span>
        </div>

        <div className="mt-8 grid grid-cols-4 gap-2 md:max-w-md md:gap-3">
          {ACTIONS.map((a) => (
            <div
              key={a.label}
              aria-disabled="true"
              className="flex flex-col items-center gap-2 rounded-2xl bg-inverse-foreground/[0.06] py-3 text-[11px] font-semibold text-inverse-foreground/80"
            >
              <span className="flex size-9 items-center justify-center rounded-full bg-inverse-foreground/10">
                <a.icon className="size-4" />
              </span>
              {a.label}
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard
          title="Recent activity"
          className="lg:col-span-2"
          action={<span className="text-xs text-muted-foreground">Last 7 days</span>}
        >
          <div aria-busy="true" className="divide-y">
            <span className="sr-only">Loading recent activity</span>
            {Array.from({ length: 5 }).map((_, i) => (
              <PlaceholderRow key={i} />
            ))}
          </div>
        </SectionCard>

        <div className="space-y-4">
          <SectionCard title="Spending this month">
            <div aria-busy="true" className="space-y-3">
              <Placeholder className="h-7 w-32" />
              <div className="flex h-24 items-end gap-1.5">
                {[40, 65, 30, 80, 55, 70, 45].map((h, i) => (
                  <Placeholder key={i} className="flex-1 rounded-sm" style-height={h} />
                ))}
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Security">
            <ul className="space-y-3 text-sm">
              <li className="flex items-center gap-3">
                <span className="flex size-8 items-center justify-center rounded-full bg-success-soft text-success">
                  <ShieldCheck className="size-4" />
                </span>
                <span className="flex-1 text-foreground">Encrypted connection</span>
                <span className="text-xs font-semibold text-success">Active</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex size-8 items-center justify-center rounded-full bg-success-soft text-success">
                  <Wifi className="size-4" />
                </span>
                <span className="flex-1 text-foreground">Environment</span>
                <span className="text-xs font-semibold text-muted-foreground">
                  {mode === "live" ? "Live" : "Test"}
                </span>
              </li>
            </ul>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
