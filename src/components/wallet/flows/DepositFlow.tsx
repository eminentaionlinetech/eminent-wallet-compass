import { useState } from "react";

import { Field } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import {
  METHOD_LABELS,
  parseAmount,
  quote,
  submitTransactionSchema,
  type DepositMethod,
  type TransactionRequest,
} from "@/lib/payments";
import { formatMoney, type CurrencyCode } from "@/lib/wallet";

import { AmountField, toFieldErrors, type FieldErrors } from "./fields";
import { ChoiceGroup, CurrencySelect, StepIndicator } from "./parts";
import { TransactionReview } from "./TransactionReview";

export function DepositFlow({ currency: initialCurrency, onClose }: { currency: CurrencyCode; onClose: () => void }) {
  const [method, setMethod] = useState<DepositMethod>("bank_transfer");
  const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency);
  const [amount, setAmount] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [review, setReview] = useState<TransactionRequest | null>(null);

  const amountMinor = parseAmount(amount);
  const preview = amountMinor ? quote({ kind: "deposit", method, amountMinor, currency }) : null;

  if (review) {
    return (
      <TransactionReview
        request={review}
        detailsLabel="Details"
        counterparty={{ title: `Your ${currency} wallet`, lines: ["Eminent Wallet"] }}
        onBack={() => setReview(null)}
        onClose={onClose}
      />
    );
  }

  function next() {
    const parsed = submitTransactionSchema.safeParse({ kind: "deposit", currency, method, amountMinor: amountMinor ?? 0 });
    const errs: FieldErrors = parsed.success ? {} : toFieldErrors(parsed.error);
    if (amountMinor === null) errs.amountMinor = "Enter a valid amount, e.g. 250.00";
    else if (preview && preview.destAmountMinor <= 0) errs.amountMinor = "Amount is too small after fees";
    setErrors(errs);
    if (Object.keys(errs).length === 0 && parsed.success) setReview(parsed.data);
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

      <ChoiceGroup
        label="Funding method"
        value={method}
        onChange={setMethod}
        options={[
          { value: "bank_transfer", label: METHOD_LABELS.bank_transfer ?? "Bank transfer", hint: "No fee" },
          { value: "card", label: METHOD_LABELS.card ?? "Debit card", hint: "1.5% fee" },
          { value: "mobile_money", label: METHOD_LABELS.mobile_money ?? "Mobile money", hint: "1% fee" },
        ]}
      />

      <Field label="Deposit into">
        {(p) => <CurrencySelect id={p.id} value={currency} onChange={setCurrency} />}
      </Field>

      <AmountField
        label="Amount to deposit"
        currency={currency}
        value={amount}
        onChange={setAmount}
        error={errors.amountMinor}
        hint={
          preview
            ? `Fee ${formatMoney(preview.feeMinor, currency)} · ${formatMoney(preview.destAmountMinor, currency)} credited`
            : undefined
        }
      />

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">Review deposit</Button>
      </div>
    </form>
  );
}
