import { useQuery } from "@tanstack/react-query";
import { Check, Copy, FlaskConical, Printer, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { LogoMark } from "@/components/shell/Logo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge, SummaryRow } from "@/components/wallet/flows/parts";
import { useAuth } from "@/lib/auth";
import { maskAccount, METHOD_LABELS, STATUS_LABELS } from "@/lib/payments";
import { displayName, profileQueryOptions } from "@/lib/profile";
import {
  counterpartyOf,
  walletHandle,
  describeTransaction,
  feeDescription,
  walletCurrency,
  type TransactionRow,
} from "@/lib/transactions";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/wallet";

const TYPE_LABELS = { send: "Money sent", deposit: "Deposit", withdrawal: "Withdrawal", conversion: "Currency conversion" } as const;

const STATUS_NOTES: Record<TransactionRow["status"], string> = {
  draft: "Saved as a Draft. No money has moved — a payment provider must be connected before this can be sent.",
  processing: "Submitted and still Processing. Funds have not settled yet; this receipt is not proof of payment.",
  completed: "Completed and settled.",
  failed: "This transaction failed. No money was taken, or any hold has been released.",
  cancelled: "This transaction was cancelled. No money was moved.",
};

function formatRate(rate: number) {
  return rate >= 1
    ? rate.toLocaleString("en-US", { maximumFractionDigits: 4 })
    : rate.toLocaleString("en-US", { maximumSignificantDigits: 4 });
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

export function ReceiptDialog({ tx, onOpenChange }: { tx: TransactionRow | null; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={tx !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94dvh] max-w-md gap-0 overflow-y-auto rounded-2xl p-0 print:top-0 print:left-0 print:max-h-none print:translate-x-0 print:translate-y-0 print:overflow-visible print:border-0 print:shadow-none">
        {tx && <Receipt tx={tx} />}
      </DialogContent>
    </Dialog>
  );
}

function Receipt({ tx }: { tx: TransactionRow }) {
  const { user } = useAuth();
  const { data: profile } = useQuery({ ...profileQueryOptions(user?.id ?? ""), enabled: !!user });
  const [copied, setCopied] = useState(false);

  const cur = walletCurrency(tx.currency);
  const dest = walletCurrency(tx.dest_currency);
  const money = (minor: number, c = cur) => formatMoney(minor, c);
  const c = counterpartyOf(tx);
  const { title } = describeTransaction(tx);
  const isTest = tx.environment === "test";
  const you = displayName(profile) || user?.email || "You";
  const converted = tx.currency !== tx.dest_currency;
  const methodLabel = tx.type === "conversion" ? "FX swap" : METHOD_LABELS[(c.method ?? tx.method) as keyof typeof METHOD_LABELS] ?? tx.method;

  const from =
    tx.type === "deposit"
      ? { name: c.simulated ? c.name ?? "Sandbox payer" : you, detail: c.simulated ? "Simulated bank transfer" : methodLabel }
      : { name: you, detail: `${cur} wallet` };
  const to =
    tx.type === "conversion"
      ? { name: `${dest} wallet`, detail: "Eminent Wallet" }
      : tx.type === "deposit"
      ? { name: `${cur} wallet`, detail: "Eminent Wallet" }
      : {
          name: c.name ?? "Recipient",
          detail:
            c.type === "wallet"
              ? walletHandle(c)
              : [c.bankName, c.accountNumber ? maskAccount(c.accountNumber) : ""].filter(Boolean).join(" "),
        };

  const shareText = [
    "EMINENT WALLET · Digital Receipt",
    `Reference: ${tx.reference}`,
    `${TYPE_LABELS[tx.type]}: ${title}`,
    `Amount: ${money(tx.amount_minor)}`,
    `Fee: ${money(tx.fee_minor)}`,
    converted ? `Exchange rate: 1 ${tx.currency} = ${formatRate(Number(tx.fx_rate))} ${tx.dest_currency}` : null,
    tx.type === "deposit" ? `Credited: ${money(tx.dest_amount_minor)}` : `Total deducted: ${money(tx.total_minor)}`,
    `Status: ${STATUS_LABELS[tx.status]}`,
    `Date: ${formatDateTime(tx.created_at)}`,
    isTest ? "TEST MODE — not a real payment." : null,
  ]
    .filter(Boolean)
    .join("\n");

  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: `Eminent Wallet receipt ${tx.reference}`, text: shareText });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success("Receipt details copied", { description: "Paste them into any message or email." });
    } catch {
      toast.error("Couldn't share this receipt", { description: "Try Print Receipt and save it as a PDF instead." });
    }
  }

  return (
    <div className="print-receipt">
      <div className="surface-inverse bg-balance px-6 pt-6 pb-5 text-inverse-foreground print:bg-none print:text-foreground">
        <div className="flex items-center justify-between gap-3 pr-6">
          <span className="flex items-center gap-2.5">
            <LogoMark className="size-7" />
            <span className="font-display text-sm font-semibold tracking-[0.14em]">EMINENT WALLET</span>
          </span>
          {isTest && (
            <span className="inline-flex items-center gap-1 rounded-full bg-warning px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-warning-foreground uppercase">
              <FlaskConical className="size-3" />
              Test
            </span>
          )}
        </div>
        <DialogTitle className="mt-5 font-mono text-[11px] font-medium tracking-[0.2em] text-inverse-muted uppercase print:text-muted-foreground">
          Digital Receipt
        </DialogTitle>
        <p className="mt-1 font-display text-3xl font-semibold tracking-tight tabular">
          {tx.type === "deposit" ? money(tx.dest_amount_minor) : money(tx.total_minor)}
        </p>
        <DialogDescription className="mt-1 text-xs text-inverse-muted print:text-muted-foreground">
          {TYPE_LABELS[tx.type]} · {title}
        </DialogDescription>
      </div>

      <div className="space-y-5 px-6 py-5">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3">
          <div className="min-w-0">
            <p className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">Reference number</p>
            <p className="mt-0.5 truncate font-mono text-sm font-semibold text-foreground">{tx.reference}</p>
          </div>
          <StatusBadge status={tx.status} />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <Party label="From" name={from.name} detail={from.detail} />
          <Party label="To" name={to.name} detail={to.detail} />
        </div>

        <dl className="divide-y rounded-xl border px-4">
          <SummaryRow
            label={tx.type === "deposit" ? "Deposit amount" : tx.type === "withdrawal" ? "Withdrawal amount" : tx.type === "conversion" ? "Amount converted" : "Amount sent"}
            value={money(tx.amount_minor)}
          />
          <SummaryRow label="Fee" value={money(tx.fee_minor)} sub={feeDescription(tx)} />
          <SummaryRow
            label="Exchange rate"
            value={converted ? `1 ${tx.currency} = ${formatRate(Number(tx.fx_rate))} ${tx.dest_currency}` : "No conversion"}
            sub={converted ? "Indicative rate at the time of the request" : undefined}
          />
          {tx.type === "conversion" && <SummaryRow label="Credited to wallet" value={money(tx.dest_amount_minor, dest)} />}
          {tx.type === "send" && <SummaryRow label="Recipient gets" value={money(tx.dest_amount_minor, dest)} />}
          {tx.type === "withdrawal" && <SummaryRow label="Arrives in bank" value={money(tx.dest_amount_minor)} />}
          <SummaryRow
            label={tx.type === "deposit" ? "Credited to wallet" : "Total deducted"}
            value={tx.type === "deposit" ? money(tx.dest_amount_minor) : money(tx.total_minor)}
            strong
          />
        </dl>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
          <Meta label="Date & time" value={formatDateTime(tx.created_at)} />
          <Meta label="Method" value={methodLabel} />
          <Meta label="Environment" value={isTest ? "Test / demo" : "Live"} />
          <Meta label="Provider ref." value={tx.provider_reference ?? "—"} mono />
          {tx.note && <Meta label="Note" value={tx.note} className="col-span-2" />}
        </dl>

        <p
          className={cn(
            "rounded-xl px-3.5 py-3 text-[12px] leading-relaxed",
            tx.status === "completed" ? "bg-success-soft text-success" : "bg-muted/70 text-foreground/80",
          )}
        >
          {STATUS_NOTES[tx.status]}
          {isTest && " Test mode — no real money is involved."}
        </p>

        <div className="grid grid-cols-2 gap-2 print:hidden">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="size-4" />
            Print Receipt
          </Button>
          <Button onClick={share}>
            {copied ? <Check className="size-4" /> : typeof navigator !== "undefined" && "share" in navigator ? <Share2 className="size-4" /> : <Copy className="size-4" />}
            {copied ? "Copied" : "Share"}
          </Button>
        </div>

        <p className="text-center font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
          Eminent Wallet · Keep this reference for any enquiry
        </p>
      </div>
    </div>
  );
}

function Party({ label, name, detail }: { label: string; name: string; detail?: string }) {
  return (
    <div className="min-w-0 rounded-xl border bg-card p-3">
      <p className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold text-foreground">{name}</p>
      {detail && <p className="truncate text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}

function Meta({ label, value, mono, className }: { label: string; value: string; mono?: boolean; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("mt-0.5 truncate font-medium text-foreground", mono && "font-mono")}>{value}</dd>
    </div>
  );
}
