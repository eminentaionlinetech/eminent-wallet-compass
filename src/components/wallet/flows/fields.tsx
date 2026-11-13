import type { ZodError } from "zod";

import { Field, TextInput } from "@/components/auth/fields";
import { formatMoney, type CurrencyCode } from "@/lib/wallet";

type FieldKey = "amountMinor" | "name" | "email" | "bankName" | "accountNumber" | "walletId" | "note" | "form";
export type FieldErrors = Partial<Record<FieldKey, string>>;

/** Maps zod issues to field names using the last path segment (e.g. recipient.name → name). */
export function toFieldErrors(error: ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[issue.path.length - 1] ?? "form") as FieldKey;
    out[key] ??= issue.message;
  }
  return out;
}

export function AmountField({
  label = "Amount",
  currency,
  value,
  onChange,
  error,
  hint,
}: {
  label?: string;
  currency: CurrencyCode;
  value: string;
  onChange: (v: string) => void;
  error?: string | undefined;
  hint?: string | undefined;
}) {
  const symbol = formatMoney(0, currency).replace(/[\d.,\s]/g, "") || currency;
  return (
    <Field label={label} error={error} hint={hint}>
      {(p) => (
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono text-sm text-muted-foreground">
            {symbol}
          </span>
          <TextInput
            {...p}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="pl-12 font-mono text-lg tabular"
          />
        </div>
      )}
    </Field>
  );
}
