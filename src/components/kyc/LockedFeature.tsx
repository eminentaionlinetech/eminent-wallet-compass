import { Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { GATED_FEATURES, TIER_LABELS, type GatedFeature, type KycTier } from "@/lib/kyc";

import { TierBadge } from "./TierBadge";

/** Shown in place of a feature the user's KYC tier doesn't unlock yet. */
export function LockedFeature({
  feature,
  tier,
  live,
  onNavigate,
  compact,
}: {
  feature: GatedFeature;
  tier: KycTier;
  live: boolean;
  onNavigate?: (() => void) | undefined;
  compact?: boolean;
}) {
  const f = GATED_FEATURES[feature];
  return (
    <div className={compact ? "rounded-xl border border-dashed p-4" : "rounded-2xl border border-dashed p-6 text-center"}>
      <div className={compact ? "flex gap-3" : "flex flex-col items-center"}>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
          <Lock className="size-5" />
        </span>
        <div className={compact ? "min-w-0" : "mt-3"}>
          <p className="text-sm font-semibold text-foreground">
            {f.label} unlocks at Tier {f.tier} · {TIER_LABELS[f.tier]}
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
            {feature === "account_number"
              ? "Your account number is issued automatically once your ID and live selfie are verified."
              : feature === "currency_accounts" || feature === "fx_swap"
                ? "Pass ID and Face Liveness verification to get USD, NGN, GBP and GHS account details and currency swaps."
                : live
                ? "Verify your identity in Live mode to use this. Live checks need a verification provider, which isn't connected yet."
                : "Verify your identity to use this. In Test mode you can simulate a successful check."}
          </p>
          <div className={compact ? "mt-2" : "mt-3 flex justify-center"}>
            <TierBadge tier={tier} />
          </div>
        </div>
      </div>
      <div className={compact ? "mt-3 flex justify-end" : "mt-5 flex justify-center"}>
        <Button asChild>
          <Link to="/verify" onClick={onNavigate}>
            Verify identity
          </Link>
        </Button>
      </div>
    </div>
  );
}
