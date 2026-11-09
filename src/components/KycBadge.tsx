import { BadgeCheck, CircleDashed, Clock, ShieldAlert } from "lucide-react";

import { KYC_LABELS, type KycStatus } from "@/lib/profile";
import { cn } from "@/lib/utils";

const STYLE: Record<KycStatus, { cls: string; icon: typeof BadgeCheck }> = {
  not_started: { cls: "border-border bg-muted text-foreground", icon: CircleDashed },
  pending: { cls: "border-warning/60 bg-warning/20 text-warning-foreground", icon: Clock },
  verified: { cls: "border-success/40 bg-success-soft text-success", icon: BadgeCheck },
  rejected: { cls: "border-destructive/30 bg-destructive/10 text-destructive", icon: ShieldAlert },
};

export function KycBadge({ status }: { status: KycStatus }) {
  const s = STYLE[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
        s.cls,
      )}
    >
      <s.icon className="size-3.5" />
      KYC: {KYC_LABELS[status]}
    </span>
  );
}
