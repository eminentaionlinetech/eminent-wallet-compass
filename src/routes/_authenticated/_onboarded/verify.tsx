import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, FlaskConical, Lock, RotateCcw, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { IdentityStep } from "@/components/kyc/IdentityStep";
import { LivenessStep } from "@/components/kyc/LivenessStep";
import { StatusPill } from "@/components/kyc/StatusPill";
import { TierBadge } from "@/components/kyc/TierBadge";
import { PageHeader, SectionCard } from "@/components/shell/PageHeader";
import { Placeholder } from "@/components/shell/Placeholder";
import { Button } from "@/components/ui/button";
import {
  ID_STATUS_LABELS,
  ID_TYPE_LABELS,
  kycCountryName,
  KYC_COUNTRIES,
  LIVENESS_STATUS_LABELS,
  TIER_BENEFITS,
  TIER_LABELS,
  type KycTier,
} from "@/lib/kyc";
import { resetTestVerification } from "@/lib/kyc.functions";
import { useKyc } from "@/lib/kyc-queries";
import { profileQueryOptions } from "@/lib/profile";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_onboarded/verify")({
  head: () => ({
    meta: [
      { title: "Identity verification · Eminent Wallet" },
      { name: "description", content: "Verify your ID number and complete a Face Liveness Check to unlock higher KYC tiers." },
      { property: "og:title", content: "Identity verification · Eminent Wallet" },
      { property: "og:description", content: "Verify your ID number and complete a Face Liveness Check to unlock higher KYC tiers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Verify,
});

function Verify() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useQuery(profileQueryOptions(user.id));
  const { data: kyc, isPending, tier, mode } = useKyc();
  const queryClient = useQueryClient();
  const reset = useServerFn(resetTestVerification);
  const [editing, setEditing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const live = mode === "live";

  const submitted = !!kyc && kyc.idStatus !== "not_started";
  const showForm = !submitted || editing;
  const profileCountry = KYC_COUNTRIES.some((c) => c.code === profile?.country) ? profile!.country! : "NG";

  async function onReset() {
    setResetting(true);
    try {
      const res = await reset();
      if (!res.ok) throw new Error();
      await queryClient.invalidateQueries({ queryKey: ["kyc"] });
      setEditing(false);
      toast("Test verification reset to Tier 0");
    } catch {
      toast.error("Couldn't reset. Please try again.");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="KYC · Verification"
        title="Identity verification"
        description="Verify your ID number, then complete a Face Liveness Check."
        actions={isPending ? <Placeholder className="h-7 w-44 rounded-full" /> : <TierBadge tier={tier} />}
      />

      <div
        className={cn(
          "flex items-start gap-3 rounded-xl border p-3.5 text-[13px]",
          live ? "border-destructive/30 bg-destructive/5" : "border-warning/60 bg-warning/15",
        )}
      >
        {live ? <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" /> : <FlaskConical className="mt-0.5 size-4 shrink-0" />}
        <p className="text-foreground/80">
          {live ? (
            <>
              <strong className="text-foreground">Live mode · Provider connection required.</strong> No identity or
              biometric provider is connected, so Live checks can't complete yet and your Live tier stays at Tier 0.
            </>
          ) : (
            <>
              <strong className="text-foreground">Test mode · simulated checks.</strong> Pick the result you want to see.
              Test verification is separate from Live and never unlocks real money.
            </>
          )}
        </p>
      </div>

      <TierLadder tier={tier} loading={isPending} />

      <SectionCard title="Step 1 · Government ID number">
        {isPending ? (
          <Placeholder className="h-40 w-full rounded-xl" />
        ) : showForm ? (
          <IdentityStep
            key={mode}
            mode={mode}
            defaultCountry={kyc?.country ?? profileCountry}
            onDone={() => setEditing(false)}
            onCancel={submitted ? () => setEditing(false) : undefined}
          />
        ) : (
          kyc && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">Country</p>
                  <p className="text-sm font-semibold text-foreground">{kycCountryName(kyc.country)}</p>
                </div>
                <StatusPill status={kyc.idStatus} label={ID_STATUS_LABELS[kyc.idStatus]} />
              </div>
              <dl className="divide-y rounded-xl border px-4">
                {kyc.idDocuments.map((d) => (
                  <div key={d.type} className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-sm text-muted-foreground">{ID_TYPE_LABELS[d.type]}</dt>
                    <dd className="font-mono text-sm tracking-wider text-foreground">{d.masked}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-xs text-muted-foreground">
                {kyc.idStatus === "verified"
                  ? "Your ID number is verified."
                  : kyc.idStatus === "pending"
                    ? "Your ID number is being checked. You'll reach Tier 1 once it's verified."
                    : kyc.idStatus === "failed"
                      ? "We couldn't verify these details. Check the numbers and try again."
                      : "Saved. This check will run once a verification provider is connected."}
              </p>
              <div className="flex justify-end">
                <Button variant="outline" onClick={() => setEditing(true)}>
                  {kyc.idStatus === "failed" ? "Try again" : "Update details"}
                </Button>
              </div>
            </div>
          )
        )}
      </SectionCard>

      <SectionCard
        title="Step 2 · Face Liveness Check"
        action={kyc && <StatusPill status={kyc.livenessStatus} label={LIVENESS_STATUS_LABELS[kyc.livenessStatus]} />}
      >
        <div className="relative">
          <div className={cn(!submitted && "pointer-events-none opacity-40 blur-[1px]")} aria-hidden={!submitted}>
            <LivenessStep mode={mode} status={kyc?.livenessStatus ?? "not_started"} disabled={!submitted} />
          </div>
          {!submitted && !isPending && (
            <div className="absolute inset-0 flex items-center justify-center">
              <p className="flex items-center gap-2 rounded-full border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-card">
                <Lock className="size-4" />
                Complete Step 1 first
              </p>
            </div>
          )}
        </div>
      </SectionCard>

      {!live && (
        <SectionCard title="Test tools">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Reset your Test verification to Tier 0 to see Send Money, Withdraw and account numbers locked again.
            </p>
            <Button variant="outline" onClick={onReset} disabled={resetting || !kyc}>
              <RotateCcw className="size-4" />
              Reset to Tier 0
            </Button>
          </div>
        </SectionCard>
      )}
    </div>
  );
}

function TierLadder({ tier, loading }: { tier: KycTier; loading: boolean }) {
  const tiers: KycTier[] = [0, 1, 2];
  return (
    <ol className="grid gap-3 md:grid-cols-3" aria-busy={loading}>
      {tiers.map((t) => {
        const reached = !loading && tier >= t;
        const current = !loading && tier === t;
        return (
          <li
            key={t}
            aria-current={current ? "step" : undefined}
            className={cn(
              "rounded-2xl border p-4 transition-colors duration-300",
              current ? "border-primary bg-card shadow-card ring-1 ring-primary" : "bg-card/60",
            )}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">Tier {t}</span>
              {reached && (
                <span className="flex size-5 items-center justify-center rounded-full bg-success text-success-foreground">
                  <Check className="size-3" />
                </span>
              )}
            </div>
            <p className="mt-1 font-display text-base font-semibold text-foreground">{TIER_LABELS[t]}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{TIER_BENEFITS[t]}</p>
          </li>
        );
      })}
    </ol>
  );
}
