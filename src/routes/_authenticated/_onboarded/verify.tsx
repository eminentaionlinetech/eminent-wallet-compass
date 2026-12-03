import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck, Check, FlaskConical, Loader2, Lock, RotateCcw, ScanFace, ShieldAlert, ShieldX, UserX } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { IdentityStep } from "@/components/kyc/IdentityStep";
import { LivenessStep } from "@/components/kyc/LivenessStep";
import { StatusPill } from "@/components/kyc/StatusPill";
import { TierBadge } from "@/components/kyc/TierBadge";
import { PageHeader, SectionCard } from "@/components/shell/PageHeader";
import { Placeholder } from "@/components/shell/Placeholder";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/wallet/flows/parts";
import { ProvisioningBanner } from "@/components/wallet/ProvisioningBanner";
import {
  ID_STATUS_LABELS,
  ID_TYPE_LABELS,
  kycCountryName,
  KYC_COUNTRIES,
  LIVE_PROVIDER_REQUIRED_MESSAGE,
  LIVENESS_STATUS_LABELS,
  TIER_BENEFITS,
  TIER_LABELS,
  VERIFICATION_FAILURE_MESSAGES,
  verificationStage,
  type KycTier,
  type TestVerificationOutcome,
} from "@/lib/kyc";
import { decideTestVerification, resetTestVerification } from "@/lib/kyc.functions";
import { useKyc, type KycVerification } from "@/lib/kyc-queries";
import { useAccountProvisioning } from "@/lib/provisioning-queries";
import { profileQueryOptions } from "@/lib/profile";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_onboarded/verify")({
  head: () => ({
    meta: [
      { title: "Identity verification · Eminent Wallet" },
      { name: "description", content: "Submit your government ID and a Face Liveness selfie. Verification and your bank account number then happen automatically." },
      { property: "og:title", content: "Identity verification · Eminent Wallet" },
      { property: "og:description", content: "Submit your government ID and a Face Liveness selfie. Verification and your bank account number then happen automatically." },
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
  const stage = verificationStage(kyc);

  const showForm = stage === "not_started" || editing;
  const canEditId = stage !== "verified";
  const selfieOpen = stage === "awaiting_selfie" || stage === "verifying" || stage === "provider_required";
  const profileCountry = KYC_COUNTRIES.some((c) => c.code === profile?.country) ? (profile?.country ?? "NG") : "NG";

  async function onReset() {
    setResetting(true);
    try {
      const res = await reset();
      if (!res.ok) throw new Error();
      await Promise.all(
        [["kyc"], ["account-provisioning"], ["virtual-account"], ["currency-accounts"]].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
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
        description="Submit your government ID and a Face Liveness selfie. We verify them together automatically."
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
              <strong className="text-foreground">Live mode.</strong> {LIVE_PROVIDER_REQUIRED_MESSAGE} Your Live tier
              stays at Tier 0 until then.
            </>
          ) : (
            <>
              <strong className="text-foreground">Test mode · simulated checks.</strong> After you submit your ID and
              selfie, use the test controls to choose what the verification provider would answer. Test verification
              never unlocks real money.
            </>
          )}
        </p>
      </div>

      {!isPending && <VerificationStatus stage={stage} kyc={kyc ?? null} live={live} onRetry={() => setEditing(true)} />}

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
            onCancel={stage !== "not_started" ? () => setEditing(false) : undefined}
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
                {stage === "verified"
                  ? "Your ID number is verified."
                  : stage === "failed"
                    ? "These details were rejected. Check your numbers, then submit them and a new selfie."
                    : stage === "provider_required"
                      ? "Saved. It can only be checked once a Live verification provider is connected."
                      : "Saved. It's checked together with your selfie."}
              </p>
              {canEditId && (
                <div className="flex justify-end">
                  <Button variant="outline" onClick={() => setEditing(true)}>
                    {stage === "failed" ? "Try again" : "Update details"}
                  </Button>
                </div>
              )}
            </div>
          )
        )}
      </SectionCard>

      <SectionCard
        title="Step 2 · Face Liveness Check"
        action={kyc && kyc.idStatus !== "not_started" && <StatusPill status={kyc.livenessStatus} label={LIVENESS_STATUS_LABELS[kyc.livenessStatus]} />}
      >
        <div className="relative">
          <div className={cn(!selfieOpen && stage !== "verified" && "pointer-events-none opacity-40 blur-[1px]")} aria-hidden={!selfieOpen && stage !== "verified"}>
            <LivenessStep mode={mode} status={kyc?.livenessStatus ?? "not_started"} disabled={!selfieOpen} />
          </div>
          {!selfieOpen && stage !== "verified" && !isPending && (
            <div className="absolute inset-0 flex items-center justify-center">
              <p className="flex items-center gap-2 rounded-full border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-card">
                <Lock className="size-4" />
                {stage === "failed" ? "Resubmit your ID first" : "Complete Step 1 first"}
              </p>
            </div>
          )}
        </div>
      </SectionCard>

      {!live && (
        <SectionCard title="Test tools">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Reset your Test verification and sandbox account number to start the whole flow again at Tier 0.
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

const TEST_CONTROLS: { outcome: TestVerificationOutcome; label: string; hint: string; icon: typeof BadgeCheck }[] = [
  { outcome: "valid", label: "Simulate Valid NIN/BVN & Face Match", hint: "Moves to Provisioning Account", icon: BadgeCheck },
  { outcome: "invalid_id", label: "Simulate Fake / Invalid BVN or NIN", hint: "Rejects the ID numbers", icon: ShieldX },
  { outcome: "mismatch", label: "Simulate Name / Face Mismatch", hint: "Rejects the selfie match", icon: UserX },
];

function VerificationStatus({
  stage,
  kyc,
  live,
  onRetry,
}: {
  stage: ReturnType<typeof verificationStage>;
  kyc: KycVerification | null;
  live: boolean;
  onRetry: () => void;
}) {
  const queryClient = useQueryClient();
  const decide = useServerFn(decideTestVerification);
  const { account, running } = useAccountProvisioning();
  const [busy, setBusy] = useState<TestVerificationOutcome | null>(null);

  async function simulate(outcome: TestVerificationOutcome) {
    setBusy(outcome);
    try {
      const res = await decide({ data: { outcome } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["kyc"] }),
        queryClient.invalidateQueries({ queryKey: ["account-provisioning"] }),
      ]);
      if (!res.ok) toast.error(res.reason === "not_verifying" ? "This verification already has a result." : "Couldn't record the result. Try again.");
      else if (res.stage === "verified") toast.success("Identity verified — provisioning your account");
      else toast.error("Verification failed");
    } catch {
      toast.error("We couldn't reach Eminent Wallet. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  if (stage === "verifying") {
    return (
      <section aria-live="polite" className="animate-page-in rounded-2xl border bg-card p-5 shadow-card">
        <div className="flex items-start gap-3">
          <span className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-muted">
            <ScanFace className="size-5" />
            <Loader2 className="absolute inset-0 size-11 animate-spin text-success/60" strokeWidth={1.2} />
          </span>
          <div className="min-w-0">
            <p className="font-display text-lg font-semibold text-foreground">Verifying Identity</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Your ID numbers and live selfie are being checked automatically against official records.
            </p>
          </div>
        </div>
        {!live && (
          <div className="mt-5 rounded-xl border border-dashed border-warning/70 bg-warning/10 p-3.5">
            <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-foreground/80 uppercase">
              <FlaskConical className="size-3.5" /> Test controls · provider result
            </p>
            <div className="mt-3 grid gap-2 md:grid-cols-3">
              {TEST_CONTROLS.map((c) => (
                <Button
                  key={c.outcome}
                  variant={c.outcome === "valid" ? "default" : "outline"}
                  className="h-auto min-h-11 flex-col items-start gap-0.5 py-2.5 text-left whitespace-normal"
                  onClick={() => void simulate(c.outcome)}
                  disabled={!!busy}
                >
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold">
                    {busy === c.outcome ? <Loader2 className="size-4 animate-spin" /> : <c.icon className="size-4" />}
                    {c.label}
                  </span>
                  <span className="text-[11px] font-normal opacity-75">{c.hint}</span>
                </Button>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }

  if (stage === "provider_required") {
    return (
      <Notice tone="warning" title="Approval blocked">
        {LIVE_PROVIDER_REQUIRED_MESSAGE}
      </Notice>
    );
  }

  if (stage === "failed") {
    return (
      <div className="animate-page-in space-y-3">
        <Notice tone="danger" title="Not verified">
          {kyc?.failureReason ? VERIFICATION_FAILURE_MESSAGES[kyc.failureReason] : "Verification Failed."}
        </Notice>
        <div className="flex justify-end">
          <Button variant="outline" onClick={onRetry}>
            Start again
          </Button>
        </div>
      </div>
    );
  }

  if (stage === "verified") {
    if (running) return <ProvisioningBanner />;
    return (
      <div className="flex animate-page-in items-start gap-3 rounded-2xl border border-success/30 bg-success-soft p-4">
        <BadgeCheck className="mt-0.5 size-5 shrink-0 text-success" />
        <p className="text-sm text-foreground">
          <strong>Identity verified.</strong>{" "}
          {account
            ? "Your bank account number is on your Dashboard and in Receive Money."
            : "Your bank account number is being prepared automatically."}
        </p>
      </div>
    );
  }

  return null;
}

function TierLadder({ tier, loading }: { tier: KycTier; loading: boolean }) {
  const tiers: KycTier[] = [0, 2];
  return (
    <ol className="grid gap-3 md:grid-cols-2" aria-busy={loading}>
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
