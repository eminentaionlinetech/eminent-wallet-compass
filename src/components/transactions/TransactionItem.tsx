import { ArrowDownToLine, ArrowLeftRight, ArrowUpRight, Landmark } from "lucide-react";

import { StatusBadge } from "@/components/wallet/flows/parts";
import { describeTransaction, walletCurrency, walletImpact, type TransactionRow } from "@/lib/transactions";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/wallet";

const ICONS = { send: ArrowUpRight, deposit: ArrowDownToLine, withdrawal: Landmark, conversion: ArrowLeftRight } as const;

export function TransactionItem({ tx, onOpen }: { tx: TransactionRow; onOpen: (tx: TransactionRow) => void }) {
  const Icon = ICONS[tx.type];
  const { title, subtitle } = describeTransaction(tx);
  const impact = walletImpact(tx);
  const time = new Date(tx.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

  return (
    <button
      type="button"
      onClick={() => onOpen(tx)}
      aria-haspopup="dialog"
      aria-label={`${title}, ${impact.sign}${formatMoney(impact.minor, walletCurrency(tx.currency))}. Open receipt`}
      className="group -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-3 text-left transition-colors duration-200 hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full",
          tx.type === "deposit" ? "bg-success-soft text-success" : "bg-muted text-foreground",
        )}
      >
        <Icon className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-foreground">{title}</span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
          {time} · <span className="font-mono">{tx.reference}</span>
          {subtitle ? ` · ${subtitle}` : ""}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span
          className={cn(
            "font-mono text-sm font-semibold tabular",
            impact.sign === "+" ? "text-success" : "text-foreground",
            tx.status === "failed" || tx.status === "cancelled" ? "text-muted-foreground line-through" : "",
          )}
        >
          {impact.sign}
          {formatMoney(impact.minor, walletCurrency(tx.currency))}
        </span>
        <StatusBadge status={tx.status} />
      </span>
    </button>
  );
}
