import { BadgeCheck, ShieldCheck, ShieldQuestion } from "lucide-react";

import { TIER_LABELS, type KycTier } from "@/lib/kyc";
import { cn } from "@/lib/utils";

const STYLE: Record<KycTier, { cls: string; inverse: string; icon: typeof BadgeCheck }> = {
  0: {
    cls: "border-border bg-muted text-foreground",
    inverse: "border-inverse-foreground/15 bg-inverse-foreground/10 text-inverse-foreground",
    icon: ShieldQuestion,
  },
  1: {
    cls: "border-success/40 bg-success-soft text-success",
    inverse: "border-success/50 bg-success/20 text-inverse-foreground",
    icon: ShieldCheck,
  },
  2: {
    cls: "border-success bg-success text-success-foreground",
    inverse: "border-success bg-success text-success-foreground",
    icon: BadgeCheck,
  },
};

/** "Tier 1 · Basic Verified" pill. Use `inverse` on dark surfaces such as the balance card. */
export function TierBadge({ tier, inverse, className }: { tier: KycTier; inverse?: boolean; className?: string }) {
  const s = STYLE[tier];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap",
        inverse ? s.inverse : s.cls,
        className,
      )}
    >
      <s.icon className="size-3.5" />
      <span className="font-mono text-[10px] tracking-wider uppercase opacity-80">Tier {tier}</span>
      <span aria-hidden className="opacity-40">·</span>
      {TIER_LABELS[tier]}
    </span>
  );
}
