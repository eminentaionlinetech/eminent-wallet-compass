import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Field, TextInput } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import { useApp } from "@/lib/app-context";
import { useAuth } from "@/lib/auth";
import { maskAccount, parseAmount, quote, submitTransactionSchema, type TransactionRequest } from "@/lib/payments";
import { displayName, profileQueryOptions } from "@/lib/profile";
import { balanceFor, balancesQueryOptions, formatMoney, type CurrencyCode } from "@/lib/wallet";

import { AmountField, toFieldErrors, type FieldErrors } from "./fields";
import { CurrencySelect, StepIndicator } from "./parts";
import { TransactionReview } from "./TransactionReview";

export function WithdrawFlow({ currency: initialCurrency, onClose }: { currency: CurrencyCode; onClose: () => void }) {
  const { mode } = useApp();
  const { user } = useAuth();
  const { data: balances } = useQuery({ ...balancesQueryOptions(user?.id ?? "", mode), enabled: !!user });
  const { data: profile } = useQuery({ ...profileQueryOptions(user?.id ?? ""), enabled: !!user });

  const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency);
  const [amount, setAmount] = useState("");
  const [name, setName] = useState(() => displayName(profile));
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [review, setReview] = useState<Extract<TransactionRequest, { kind: "withdrawal" }> | null>(null);

  const available = balanceFor(balances, currency).available_minor;
  const amountMinor = parseAmount(amount);
  const preview = amountMinor ? quote({ kind: "withdrawal", method: "bank", amountMinor, currency }) : null;

  if (review) {
    const d = review.destination;
    return (
      <TransactionReview
        request={review}
        detailsLabel="Details"
        counterparty={{ title: d.bankName, lines: [d.name, maskAccount(d.accountNumber)] }}
        onBack={() => setReview(null)}
        onClose={onClose}
      />
    );
  }

  function next() {
    const parsed = submitTransactionSchema.safeParse({
      kind: "withdrawal",
      currency,
      amountMinor: amountMinor ?? 0,
      destination: { type: "bank", name, bankName, accountNumber },
    });
    const errs: FieldErrors = parsed.success ? {} : toFieldErrors(parsed.error);
    if (amountMinor === null) errs.amountMinor = "Enter a valid amount, e.g. 250.00";
    else if (preview && preview.totalMinor > available)
      errs.amountMinor = `Total ${formatMoney(preview.totalMinor, currency)} exceeds your available ${formatMoney(available, currency)}`;
    setErrors(errs);
    if (Object.keys(errs).length === 0 && parsed.success && parsed.data.kind === "withdrawal") setReview(parsed.data);
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        next();
      }}
      className="space-y-4"
    >
      <StepIndicator labels={["Details", "Review", "Confirm", "Status"]} current={0} />

      <Field label="Withdraw from">
        {(p) => <CurrencySelect id={p.id} value={currency} onChange={setCurrency} />}
      </Field>

      <AmountField
        label="Amount to withdraw"
        currency={currency}
        value={amount}
        onChange={setAmount}
        error={errors.amountMinor}
        hint={
          preview
            ? `1% fee ${formatMoney(preview.feeMinor, currency)} · total ${formatMoney(preview.totalMinor, currency)}`
            : `Available: ${formatMoney(available, currency)}`
        }
      />

      <Field label="Account holder name" error={errors.name} hint="Withdrawals can only go to an account in your name.">
        {(p) => <TextInput {...p} value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Bank name" error={errors.bankName}>
          {(p) => <TextInput {...p} value={bankName} onChange={(e) => setBankName(e.target.value)} />}
        </Field>
        <Field label="Account number" error={errors.accountNumber}>
          {(p) => (
            <TextInput
              {...p}
              inputMode="numeric"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              autoComplete="off"
            />
          )}
        </Field>
      </div>

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">Review withdrawal</Button>
      </div>
    </form>
  );
}
