import { FlaskConical, ShieldAlert } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { useApp } from "@/lib/app-context";
import { cn } from "@/lib/utils";
import { isWalletCurrency } from "@/lib/fx";
import type { CurrencyCode } from "@/lib/wallet";

import { LockedFeature } from "@/components/kyc/LockedFeature";
import { Placeholder } from "@/components/shell/Placeholder";
import { isUnlocked } from "@/lib/kyc";
import { useKyc } from "@/lib/kyc-queries";

import { DepositFlow } from "./flows/DepositFlow";
import { ReceiveFlow } from "./flows/ReceiveFlow";
import { SendMoneyFlow } from "./flows/SendMoneyFlow";
import { WithdrawFlow } from "./flows/WithdrawFlow";
import type { WalletAction } from "./wallet-actions";

type Props = {
  action: WalletAction | null;
  currency: CurrencyCode;
  onOpenChange: (open: boolean) => void;
};

/** Wallet action panel: a dialog on desktop, a bottom sheet on phones. */
export function WalletActionPanel({ action, currency, onOpenChange }: Props) {
  const isMobile = useIsMobile();
  const open = action !== null;
  const close = () => onOpenChange(false);

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          className="max-h-[94dvh] overflow-y-auto rounded-t-3xl px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
        >
          <div aria-hidden className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-muted" />
          {action && (
            <>
              <SheetHeader className="text-left">
                <PanelHeading action={action} Title={SheetTitle} Description={SheetDescription} />
              </SheetHeader>
              <PanelBody action={action} currency={currency} onClose={close} />
            </>
          )}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto rounded-2xl p-6">
        {action && (
          <>
            <DialogHeader>
              <PanelHeading action={action} Title={DialogTitle} Description={DialogDescription} />
            </DialogHeader>
            <PanelBody action={action} currency={currency} onClose={close} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function PanelHeading({
  action,
  Title,
  Description,
}: {
  action: WalletAction;
  Title: typeof DialogTitle;
  Description: typeof DialogDescription;
}) {
  return (
    <div className="flex items-start gap-3.5 pr-6">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
        <action.icon className="size-5" />
      </span>
      <div className="min-w-0 space-y-1">
        <Title className="font-display text-lg leading-tight">{action.title}</Title>
        <Description className="text-sm">{action.description}</Description>
      </div>
    </div>
  );
}

function PanelBody({ action, currency, onClose }: { action: WalletAction; currency: CurrencyCode; onClose: () => void }) {
  const { mode } = useApp();
  const { tier, isPending } = useKyc();
  const live = mode === "live";
  const gated = action.id === "send" || action.id === "withdraw" ? action.id : null;

  return (
    <div className="mt-4 space-y-4">
      <div
        className={cn(
          "flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium",
          live ? "bg-destructive/10 text-destructive" : "bg-warning/25 text-warning-foreground",
        )}
      >
        {live ? <ShieldAlert className="size-3.5" /> : <FlaskConical className="size-3.5" />}
        {live
          ? "Live mode · real funds. No payment provider is connected yet."
          : "Test mode · uses simulated test funds only"}
      </div>

      {gated && isPending ? (
        <Placeholder className="h-48 w-full rounded-2xl" />
      ) : gated && !isUnlocked(gated, tier) ? (
        <LockedFeature feature={gated} tier={tier} live={live} onNavigate={onClose} />
      ) : (
        <>
          {action.id === "send" && <SendMoneyFlow currency={currency} onClose={onClose} />}
          {action.id === "withdraw" && <WithdrawFlow currency={currency} onClose={onClose} />}
        </>
      )}
      {action.id === "deposit" && <DepositFlow currency={currency} onClose={onClose} />}
      {action.id === "receive" && <ReceiveFlow onClose={onClose} currency={isWalletCurrency(currency) ? currency : "USD"} />}
    </div>
  );
}
