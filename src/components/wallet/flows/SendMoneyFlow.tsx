import { useQuery } from "@tanstack/react-query";
import { Building2, Wallet } from "lucide-react";
import { useState } from "react";

import { Field, TextInput } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useApp } from "@/lib/app-context";
import { useAuth } from "@/lib/auth";
import { TIER_LABELS } from "@/lib/kyc";
import {
  maskAccount,
  parseAmount,
  quote,
  submitTransactionSchema,
  type SendMethod,
  type TransactionRequest,
} from "@/lib/payments";
import type { RecipientPreview } from "@/lib/recipients";
import { balanceFor, balancesQueryOptions, formatMoney, type CurrencyCode } from "@/lib/wallet";

import { AmountField, toFieldErrors, type FieldErrors } from "./fields";
import { CurrencySelect, StepIndicator } from "./parts";
import { RecipientCard, RecipientLookup } from "./RecipientLookup";
import { TransactionReview } from "./TransactionReview";

export function SendMoneyFlow({ currency: initialCurrency, onClose }: { currency: CurrencyCode; onClose: () => void }) {
  const { mode } = useApp();
  const { user } = useAuth();
  const { data: balances } = useQuery({ ...balancesQueryOptions(user?.id ?? "", mode), enabled: !!user });

  const [type, setType] = useState<SendMethod>("wallet");
  const [recipient, setRecipient] = useState<RecipientPreview | null>(null);
  const [name, setName] = useState("");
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
        counterparty={
          r.type === "wallet" && recipient
            ? {
                title: recipient.name,
                lines: [
                  `Eminent Wallet · Tier ${recipient.tier} ${TIER_LABELS[recipient.tier]}`,
                  recipient.username ? `@${recipient.username} · ${recipient.walletId}` : recipient.walletId,
                ],
              }
            : r.type === "bank"
              ? { title: r.name, lines: [r.bankName, maskAccount(r.accountNumber)] }
              : { title: "Recipient", lines: [] }
        }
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
      recipient: type === "wallet" ? { type, walletId: recipient?.walletId ?? "" } : { type, name, bankName, accountNumber },
      note: note.trim() || undefined,
    });
    const errs: FieldErrors = parsed.success ? {} : toFieldErrors(parsed.error);
    if (amountMinor === null) errs.amountMinor = "Enter a valid amount, e.g. 250.00";
    else if (preview && preview.totalMinor > available)
      errs.amountMinor = `Total ${formatMoney(preview.totalMinor, currency)} exceeds your available ${formatMoney(available, currency)}`;
    setErrors(errs);
    if (Object.keys(errs).length === 0 && parsed.success && parsed.data.kind === "send") setReview(parsed.data);
  }

  const showAmount = type === "bank" || recipient !== null;

  return (
    <div className="space-y-4">
      <StepIndicator labels={["Recipient", "Review", "Confirm", "Status"]} current={0} />

      <Tabs
        value={type}
        onValueChange={(v) => {
          setType(v as SendMethod);
          setErrors({});
        }}
      >
        <TabsList className="grid h-auto w-full grid-cols-2 rounded-xl p-1">
          <TabsTrigger value="wallet" className="flex-col gap-0.5 rounded-lg py-2">
            <span className="flex items-center gap-1.5 text-[13px] font-semibold">
              <Wallet className="size-3.5" />
              Eminent Wallet Transfer
            </span>
            <span className="text-[10px] font-normal opacity-70">No transfer fee</span>
          </TabsTrigger>
          <TabsTrigger value="bank" className="flex-col gap-0.5 rounded-lg py-2">
            <span className="flex items-center gap-1.5 text-[13px] font-semibold">
              <Building2 className="size-3.5" />
              Bank Transfer
            </span>
            <span className="text-[10px] font-normal opacity-70">1% transfer fee</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {type === "wallet" &&
        (recipient ? (
          <RecipientCard
            recipient={recipient}
            onChange={() => {
              setRecipient(null);
              setErrors({});
            }}
          />
        ) : (
          <RecipientLookup onFound={setRecipient} />
        ))}

      {type === "wallet" && !recipient && (
        <div className="flex justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      )}

      {showAmount && (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
          className="space-y-4"
        >
          {type === "bank" && (
            <>
              <Field label="Recipient's full name" error={errors.name}>
                {(p) => <TextInput {...p} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />}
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
            </>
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

          {(errors.walletId || errors.form) && (
            <p role="alert" className="text-xs text-destructive">
              {errors.walletId ?? errors.form}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Review transfer</Button>
          </div>
        </form>
      )}
    </div>
  );
}
