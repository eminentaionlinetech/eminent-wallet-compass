import { createFileRoute, Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";

import { PageHeader, SectionCard } from "@/components/shell/PageHeader";
import { Placeholder, PlaceholderRow } from "@/components/shell/Placeholder";
import { useSuspenseQuery } from "@tanstack/react-query";

import { useApp } from "@/lib/app-context";
import { rolesQueryOptions } from "@/lib/profile";

export const Route = createFileRoute("/_authenticated/_onboarded/admin")({
  head: () => ({
    meta: [
      { title: "Admin · Eminent Wallet" },
      { name: "description", content: "Staff tools for reviewing accounts and activity." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Admin · Eminent Wallet" },
      { property: "og:description", content: "Staff tools for reviewing accounts and activity." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(rolesQueryOptions(context.user.id)),
  component: Admin,
});

const STATS = ["Active users", "Volume today", "Pending reviews", "Flagged"];
const SYSTEMS = ["Payments", "Ledger", "Notifications"];

function Admin() {
  const { mode } = useApp();
  const { user } = Route.useRouteContext();
  const { data: roles } = useSuspenseQuery(rolesQueryOptions(user.id));

  if (!roles.includes("admin")) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="max-w-sm text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-muted text-foreground">
            <Lock className="size-6" />
          </span>
          <h1 className="mt-5 text-xl font-semibold text-foreground">Admin access required</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This area is only available to Eminent Wallet staff.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Staff"
        title="Admin"
        description={`Operations overview · ${mode === "live" ? "Live environment" : "Test environment"}`}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-busy="true">
        {STATS.map((s) => (
          <SectionCard key={s}>
            <p className="text-xs font-medium text-muted-foreground">{s}</p>
            <Placeholder className="mt-3 h-7 w-20" />
          </SectionCard>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title="Review queue" className="lg:col-span-2">
          <div aria-busy="true" className="divide-y">
            {Array.from({ length: 4 }).map((_, i) => (
              <PlaceholderRow key={i} />
            ))}
          </div>
        </SectionCard>

        <SectionCard title="System status">
          <ul className="space-y-3 text-sm">
            {SYSTEMS.map((s) => (
              <li key={s} className="flex items-center justify-between">
                <span className="text-foreground">{s}</span>
                <Placeholder className="h-5 w-20 rounded-full" />
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>
    </div>
  );
}
