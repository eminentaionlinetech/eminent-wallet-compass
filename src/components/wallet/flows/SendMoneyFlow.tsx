import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Field, TextInput } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useApp } from "@/lib/app-context";
import { useAuth } from "@/lib/auth";
import {
  maskAccount,
  parseAmount,
  quote,
  submitTransactionSchema,
  type SendMethod,
  type TransactionRequest,
} from "@/lib/payments";
import { balanceFor, balancesQueryOptions, formatMoney, type CurrencyCode } from "@/lib/wallet";

import { AmountField, toFieldErrors, type FieldErrors } from "./fields";
import { ChoiceGroup, CurrencySelect, StepIndicator } from "./parts";
import { TransactionReview } from "./TransactionReview";

export function SendMoneyFlow({ currency: initialCurrency, onClose }: { currency: CurrencyCode; onClose: () => void }) {
  const { mode } = useApp();
  const { user } = useAuth();
  const { data: balances } = useQuery({ ...balancesQueryOptions(user?.id ?? "", mode), enabled: !!user });

  const [type, setType] = useState<SendMethod>("wallet");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency);
  const [destCurrency, setDestCurrency] = useState<CurrencyCode>(initialCurrency);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [review, setReview] = useState<Extract<TransactionRequest, { kind: "send" }> | null>(null);

  const available = balanceFor(balances, currency).available_minor;
  const amountMinor = parseAmount(amount);
  const preview = amountMinor ? quote({ kind: "send", method: type, amountMinor, currency, destCurrency }) : null;

  if (review) {
    const r = review.recipient;
    return (
      <TransactionReview
        request={review}
        detailsLabel="Recipient"
        counterparty={{
          title: r.name,
          lines: r.type === "wallet" ? ["Eminent Wallet", r.email] : [r.bankName, maskAccount(r.accountNumber)],
        }}
        onBack={() => setReview(null)}
        onClose={onClose}
      />
    );
  }

  function next() {
    const parsed = submitTransactionSchema.safeParse({
      kind: "send",
      currency,
      destCurrency,
      amountMinor: amountMinor ?? 0,
      recipient: type === "wallet" ? { type, name, email } : { type, name, bankName, accountNumber },
      note: note.trim() || undefined,
    });
    const errs: FieldErrors = parsed.success ? {} : toFieldErrors(parsed.error);
    if (amountMinor === null) errs.amountMinor = "Enter a valid amount, e.g. 250.00";
    else if (preview && preview.totalMinor > available)
      errs.amountMinor = `Total ${formatMoney(preview.totalMinor, currency)} exceeds your available ${formatMoney(available, currency)}`;
    if (email.trim().toLowerCase() === user?.email?.toLowerCase()) errs.email = "You can't send money to yourself";
    setErrors(errs);
    if (Object.keys(errs).length === 0 && parsed.success && parsed.data.kind === "send") setReview(parsed.data);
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
      <StepIndicator labels={["Recipient", "Review", "Confirm", "Status"]} current={0} />

      <ChoiceGroup
        label="Send to"
        value={type}
        onChange={setType}
        options={[
          { value: "wallet", label: "Eminent Wallet user", hint: "No transfer fee" },
          { value: "bank", label: "Bank account", hint: "1% transfer fee" },
        ]}
      />

      <Field label="Recipient's full name" error={errors.name}>
        {(p) => <TextInput {...p} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />}
      </Field>

      {type === "wallet" ? (
        <Field label="Recipient's email" error={errors.email}>
          {(p) => (
            <TextInput {...p} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
          )}
        </Field>
      ) : (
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
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="From wallet">
          {(p) => <CurrencySelect id={p.id} value={currency} onChange={setCurrency} />}
        </Field>
        <Field label="Recipient gets">
          {(p) => <CurrencySelect id={p.id} value={destCurrency} onChange={setDestCurrency} />}
        </Field>
      </div>

      <AmountField
        label="Amount to send"
        currency={currency}
        value={amount}
        onChange={setAmount}
        error={errors.amountMinor}
        hint={
          preview
            ? `Fee ${formatMoney(preview.feeMinor, currency)} · recipient gets ${formatMoney(preview.destAmountMinor, destCurrency)}`
            : `Available: ${formatMoney(available, currency)}`
        }
      />

      <Field label="Note for recipient" optional error={errors.note}>
        {(p) => (
          <Textarea
            {...p}
            rows={2}
            maxLength={140}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="rounded-lg bg-card"
          />
        )}
      </Field>

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">Review transfer</Button>
      </div>
    </form>
  );
}
