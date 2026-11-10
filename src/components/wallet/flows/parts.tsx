import { AlertTriangle, Check, Info } from "lucide-react";
import type { ReactNode } from "react";

import { inputClass } from "@/components/auth/fields";
import { STATUS_LABELS, type TxStatus } from "@/lib/payments";
import { cn } from "@/lib/utils";
import { CURRENCIES, type CurrencyCode } from "@/lib/wallet";

export function StepIndicator({ labels, current }: { labels: string[]; current: number }) {
  return (
    <ol aria-label="Progress" className="flex items-center gap-1.5">
      {labels.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className="flex min-w-0 flex-1 flex-col gap-1.5" aria-current={active ? "step" : undefined}>
            <span
              className={cn(
                "h-1 rounded-full transition-colors duration-300",
                done ? "bg-success" : active ? "bg-primary" : "bg-muted",
              )}
            />
            <span
              className={cn(
                "flex items-center gap-1 truncate font-mono text-[10px] tracking-wider uppercase",
                active ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {done && <Check className="size-3 text-success" />}
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function ChoiceGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium text-foreground">{label}</legend>
      <div className={cn("grid gap-2", options.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(o.value)}
              className={cn(
                "rounded-xl border px-3 py-2.5 text-left transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                selected ? "border-primary bg-primary/[0.04] ring-1 ring-primary" : "bg-card hover:border-foreground/30",
              )}
            >
              <span className="block text-[13px] font-semibold text-foreground">{o.label}</span>
              {o.hint && <span className="mt-0.5 block text-[11px] text-muted-foreground">{o.hint}</span>}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function CurrencySelect({
  id,
  value,
  onChange,
  ...aria
}: {
  id?: string;
  value: CurrencyCode;
  onChange: (v: CurrencyCode) => void;
  "aria-label"?: string;
}) {
  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value as CurrencyCode)}
      className={cn(inputClass, "w-full border px-3 font-mono text-sm")}
      {...aria}
    >
      {CURRENCIES.map((c) => (
        <option key={c.code} value={c.code}>
          {c.code} · {c.name}
        </option>
      ))}
    </select>
  );
}

export function SummaryRow({
  label,
  value,
  sub,
  strong,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  strong?: boolean;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 py-2.5", strong && "pt-3.5")}>
      <dt className={cn("text-sm", strong ? "font-semibold text-foreground" : "text-muted-foreground")}>{label}</dt>
      <dd className="text-right">
        <span
          className={cn(
            "font-mono tabular",
            strong ? "text-base font-semibold text-foreground" : "text-sm text-foreground",
          )}
        >
          {value}
        </span>
        {sub && <span className="mt-0.5 block text-[11px] text-muted-foreground">{sub}</span>}
      </dd>
    </div>
  );
}

export function Notice({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "warning" | "danger";
  title: string;
  children?: ReactNode;
}) {
  const Icon = tone === "info" ? Info : AlertTriangle;
  return (
    <div
      role={tone === "info" ? "status" : "alert"}
      className={cn(
        "flex gap-3 rounded-xl border p-3.5",
        tone === "info" && "border-border bg-muted/50",
        tone === "warning" && "border-warning/60 bg-warning/15",
        tone === "danger" && "border-destructive/30 bg-destructive/5",
      )}
    >
      <Icon
        className={cn(
          "mt-0.5 size-4 shrink-0",
          tone === "danger" ? "text-destructive" : tone === "warning" ? "text-warning-foreground" : "text-muted-foreground",
        )}
      />
      <div className="min-w-0">
        <p className={cn("text-sm font-semibold", tone === "danger" ? "text-destructive" : "text-foreground")}>{title}</p>
        {children && <div className="mt-0.5 text-[13px] leading-relaxed text-foreground/75">{children}</div>}
      </div>
    </div>
  );
}

export function StatusBadge({ status, className }: { status: TxStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase",
        status === "draft" && "bg-muted text-muted-foreground",
        status === "processing" && "bg-warning/25 text-warning-foreground",
        status === "completed" && "bg-success-soft text-success",
        (status === "failed" || status === "cancelled") && "bg-destructive/10 text-destructive",
        className,
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full bg-current",
          status === "processing" && "animate-pulse",
        )}
      />
      {STATUS_LABELS[status]}
    </span>
  );
}
