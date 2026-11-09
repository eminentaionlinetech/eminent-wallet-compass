import { createFileRoute } from "@tanstack/react-router";
import { Bell, ChevronRight, CreditCard, Fingerprint, Globe, KeyRound, UserRound } from "lucide-react";

import { PageHeader, SectionCard } from "@/components/shell/PageHeader";
import { Placeholder } from "@/components/shell/Placeholder";
import { Switch } from "@/components/ui/switch";
import { useApp } from "@/lib/app-context";

export const Route = createFileRoute("/_authenticated/_onboarded/profile")({
  head: () => ({
    meta: [
      { title: "Profile · Eminent Wallet" },
      { name: "description", content: "Your Eminent Wallet account, security and preferences." },
      { property: "og:title", content: "Profile · Eminent Wallet" },
      { property: "og:description", content: "Your Eminent Wallet account, security and preferences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Profile,
});

const SECTIONS = [
  {
    title: "Account",
    rows: [
      { label: "Personal details", icon: UserRound },
      { label: "Linked cards & banks", icon: CreditCard },
    ],
  },
  {
    title: "Security",
    rows: [
      { label: "Password", icon: KeyRound },
      { label: "Biometric sign-in", icon: Fingerprint },
    ],
  },
  {
    title: "Preferences",
    rows: [
      { label: "Notifications", icon: Bell },
      { label: "Language & currency", icon: Globe },
    ],
  },
];

function Profile() {
  const { role, setRole } = useApp();

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Account" title="Profile" description="Your account, security and preferences." />

      <SectionCard>
        <div aria-busy="true" className="flex items-center gap-4">
          <span className="sr-only">Loading profile</span>
          <Placeholder className="size-16 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Placeholder className="h-5 w-40" />
            <Placeholder className="h-3.5 w-56 max-w-full" />
          </div>
        </div>
      </SectionCard>

      <div className="grid gap-4 md:grid-cols-3">
        {SECTIONS.map((s) => (
          <SectionCard key={s.title} title={s.title}>
            <ul className="-mx-2">
              {s.rows.map((r) => (
                <li
                  key={r.label}
                  className="flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm text-foreground"
                >
                  <r.icon className="size-4 text-muted-foreground" />
                  <span className="flex-1">{r.label}</span>
                  <ChevronRight className="size-4 text-muted-foreground/60" />
                </li>
              ))}
            </ul>
          </SectionCard>
        ))}
      </div>

      <SectionCard>
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-foreground">Preview as admin</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Design preview only — shows the Admin area in the menu. Real access will come from
              sign-in.
            </p>
          </div>
          <Switch
            aria-label="Preview as admin"
            checked={role === "admin"}
            onCheckedChange={(v) => setRole(v ? "admin" : "user")}
            className="data-[state=checked]:bg-success"
          />
        </div>
      </SectionCard>
    </div>
  );
}
