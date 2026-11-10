import { FlaskConical, ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { useApp } from "@/lib/app-context";
import { cn } from "@/lib/utils";
import type { CurrencyCode } from "@/lib/wallet";

import { DepositFlow } from "./flows/DepositFlow";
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
  const live = mode === "live";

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

      {action.id === "send" && <SendMoneyFlow currency={currency} onClose={onClose} />}
      {action.id === "deposit" && <DepositFlow currency={currency} onClose={onClose} />}
      {action.id === "withdraw" && <WithdrawFlow currency={currency} onClose={onClose} />}
      {action.id === "receive" && <ComingSoon action={action} onClose={onClose} />}
    </div>
  );
}

function ComingSoon({ action, onClose }: { action: WalletAction; onClose: () => void }) {
  return (
    <>
      <ol className="space-y-2.5">
        {action.steps.map((step, i) => (
          <li key={step.label} className="flex gap-3 rounded-xl border border-dashed bg-muted/40 p-3.5">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full border bg-card font-mono text-[11px] font-semibold text-muted-foreground">
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">{step.label}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{step.hint}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
        <Button disabled title="Coming soon">
          {action.cta}
          <span className="ml-1 font-mono text-[10px] opacity-70">· soon</span>
        </Button>
      </div>
    </>
  );
}
