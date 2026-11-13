import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Hourglass, KeyRound, Loader2, PlugZap, ShieldCheck } from "lucide-react";
import { useState } from "react";

import { PinDialog } from "@/components/security/PinDialog";
import { PinInput } from "@/components/security/PinInput";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useApp } from "@/lib/app-context";
import { useAuth } from "@/lib/auth";
import {
  FEES_BPS,
  METHOD_LABELS,
  methodOf,
  needsAuthorisation,
  quoteRequest,
  type SubmitResult,
  type TransactionRequest,
} from "@/lib/payments";
import { submitTransaction } from "@/lib/payments.functions";
import { usePinStatus } from "@/lib/kyc-queries";
import { displayName, profileQueryOptions } from "@/lib/profile";
import { pinErrorMessage } from "@/lib/security";
import { cn } from "@/lib/utils";
import { CURRENCIES, formatMoney } from "@/lib/wallet";

import { ChoiceGroup, Notice, StatusBadge, StepIndicator, SummaryRow } from "./parts";

/** How long the browser waits for the server before showing a "no response yet" notice. */
const CLIENT_TIMEOUT_MS = 15_000;

type Phase = "review" | "confirm" | "submitting" | "result";
type Outcome = SubmitResult["outcome"] | "client_timeout";

const NOUN = { send: "transfer", deposit: "deposit", withdrawal: "withdrawal" } as const;

export function TransactionReview({
  request,
  detailsLabel,
  counterparty,
  onBack,
  onClose,
}: {
  request: TransactionRequest;
  detailsLabel: string;
  counterparty: { title: string; lines: string[] };
  onBack: () => void;
  onClose: () => void;
}) {
  const { mode } = useApp();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const submit = useServerFn(submitTransaction);
  const { data: profile } = useQuery({ ...profileQueryOptions(user?.id ?? ""), enabled: !!user });

  const [phase, setPhase] = useState<Phase>("review");
  const [agreed, setAgreed] = useState(false);
  const [scenario, setScenario] = useState<"normal" | "timeout">("normal");
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [tx, setTx] = useState<SubmitResult["transaction"]>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [pinDialogOpen, setPinDialogOpen] = useState(false);
  const needsPin = needsAuthorisation(request.kind);
  const { data: pinStatus, isPending: pinPending } = usePinStatus();

  const q = quoteRequest(request);
  const noun = NOUN[request.kind];
  const live = mode === "live";
  const money = (minor: number, cur = q.currency) => formatMoney(minor, cur);
  const senderName = displayName(profile) || user?.email || "You";
  const walletName = `${CURRENCIES.find((c) => c.code === q.currency)?.code} wallet`;

  const stepIndex = phase === "review" ? 1 : phase === "result" ? 3 : 2;

  async function run() {
    setPhase("submitting");
    setSubmitError(null);
    try {
      const result = await Promise.race([
        submit({
          data: { environment: mode, idempotencyKey, testScenario: scenario, request, pin: needsPin ? pin : undefined },
        }),
        new Promise<"timeout">((resolve) => setTimeout(() => resolve("timeout"), CLIENT_TIMEOUT_MS)),
      ]);
      if (result === "timeout") {
        setOutcome("client_timeout");
        setPhase("result");
      } else if (result.outcome === "insufficient_funds") {
        setSubmitError("Your available balance is too low for this. Nothing was sent.");
        setPhase("confirm");
      } else if (result.outcome === "kyc_required") {
        setSubmitError("Your identity isn't verified to Tier 1 in this mode, so this can't be authorised. Nothing was sent.");
        setPhase("confirm");
      } else if (result.outcome === "pin_not_set") {
        setSubmitError(pinErrorMessage({ result: "not_set" }));
        setPhase("confirm");
      } else if (result.outcome === "pin_invalid") {
        setPin("");
        setSubmitError(pinErrorMessage({ result: "invalid", attemptsLeft: result.pin?.attemptsLeft ?? 0 }));
        setPhase("confirm");
      } else if (result.outcome === "pin_locked") {
        setPin("");
        setSubmitError(pinErrorMessage({ result: "locked", lockedUntil: result.pin?.lockedUntil ?? new Date().toISOString() }));
        setPhase("confirm");
      } else if (result.outcome === "recipient_not_found") {
        setSubmitError("We couldn't confirm this recipient's wallet any more. Go back and look them up again. Nothing was sent.");
        setPhase("confirm");
      } else if (result.outcome === "error") {
        setSubmitError(`We couldn't submit this ${noun}. Nothing was sent — please try again.`);
        setPhase("confirm");
      } else {
        setOutcome(result.outcome);
        setTx(result.transaction);
        setPhase("result");
      }
    } catch {
      setSubmitError(`We couldn't reach Eminent Wallet. Nothing was sent — check your connection and try again.`);
      setPhase("confirm");
    } finally {
      void queryClient.invalidateQueries({ queryKey: ["wallet-transactions"] });
      void queryClient.invalidateQueries({ queryKey: ["wallet-balances"] });
      if (needsPin) void queryClient.invalidateQueries({ queryKey: ["pin-status"] });
    }
  }

  const steps = [detailsLabel, "Review", "Confirm", "Status"];

  if (phase === "result" && outcome) {
    return (
      <div className="space-y-5">
        <StepIndicator labels={steps} current={3} />
        <ResultView outcome={outcome} tx={tx} noun={noun} outgoing={request.kind !== "deposit"} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {outcome === "client_timeout" ? (
            <Button onClick={run} variant="outline">
              Check status
            </Button>
          ) : (
            <Button asChild variant="outline">
              <Link to="/transactions" onClick={onClose}>
                View transactions
              </Link>
            </Button>
          )}
          <Button onClick={onClose}>Done</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <StepIndicator labels={steps} current={stepIndex} />

      {phase === "review" && (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <Party label="From" title={senderName} lines={[walletName, user?.email ?? ""]} />
            <Party label="To" title={counterparty.title} lines={counterparty.lines} />
          </div>

          <dl className="divide-y rounded-xl border px-4">
            <Breakdown request={request} />
          </dl>

          {request.kind === "send" && request.note && (
            <p className="text-xs text-muted-foreground">
              Note to recipient: <span className="text-foreground">{request.note}</span>
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button variant="ghost" onClick={onBack}>
              <ArrowLeft className="size-4" />
              Edit details
            </Button>
            <Button onClick={() => setPhase("confirm")}>Continue</Button>
          </div>
        </>
      )}

      {(phase === "confirm" || phase === "submitting") && (
        <>
          <div className="rounded-2xl bg-muted/60 p-5 text-center">
            <p className="text-xs font-medium text-muted-foreground">
              {request.kind === "deposit" ? "You'll be charged" : "Total deducted from your wallet"}
            </p>
            <p className="mt-1 font-display text-3xl font-semibold tabular">{money(q.totalMinor)}</p>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {request.kind === "deposit"
                ? `${money(q.destAmountMinor)} credited to your ${walletName}`
                : `${money(q.destAmountMinor, q.destCurrency)} to ${counterparty.title}`}
            </p>
          </div>

          {live ? (
            <Notice tone="danger" title="Live mode · real funds">
              This is a real payment instruction. Check every detail before you authorise it.
            </Notice>
          ) : (
            <ChoiceGroup
              label="Test scenario"
              value={scenario}
              onChange={setScenario}
              options={[
                { value: "normal", label: "Provider responds", hint: "Normal sandbox reply" },
                { value: "timeout", label: "Provider times out", hint: "See how delays are handled" },
              ]}
            />
          )}

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border p-3.5">
            <Checkbox
              checked={agreed}
              onCheckedChange={(v) => setAgreed(v === true)}
              disabled={phase === "submitting"}
              className="mt-0.5"
              aria-describedby="authorise-text"
            />
            <span id="authorise-text" className="text-[13px] leading-relaxed text-foreground">
              I've checked the details and I authorise Eminent Wallet to{" "}
              {request.kind === "send"
                ? `send ${money(q.destAmountMinor, q.destCurrency)} to ${counterparty.title}, deducting ${money(q.totalMinor)} from my ${walletName}.`
                : request.kind === "withdrawal"
                  ? `withdraw ${money(q.destAmountMinor)} to ${counterparty.title}, deducting ${money(q.totalMinor)} from my ${walletName}.`
                  : `charge ${money(q.totalMinor)} to my ${METHOD_LABELS[methodOf(request) as keyof typeof METHOD_LABELS]?.toLowerCase()} and credit ${money(q.destAmountMinor)} to my ${walletName}.`}
            </span>
          </label>

          {needsPin && (
            <div className="rounded-xl border p-4">
              <div className="mb-3 flex items-center gap-2">
                <KeyRound className="size-4 text-muted-foreground" />
                <p className="text-sm font-semibold text-foreground">Transaction PIN</p>
              </div>
              {pinPending ? null : !pinStatus?.isSet ? (
                <div className="space-y-3">
                  <p className="text-[13px] text-muted-foreground">
                    You need a 4-digit transaction PIN to authorise transfers and withdrawals.
                  </p>
                  <Button type="button" variant="outline" className="w-full" onClick={() => setPinDialogOpen(true)}>
                    Set up PIN
                  </Button>
                </div>
              ) : pinStatus.lockedUntil ? (
                <p className="text-[13px] text-destructive">
                  {pinErrorMessage({ result: "locked", lockedUntil: pinStatus.lockedUntil })}
                </p>
              ) : (
                <div className="space-y-2">
                  <PinInput
                    label="Enter your 4-digit transaction PIN"
                    value={pin}
                    onChange={setPin}
                    disabled={phase === "submitting"}
                    invalid={!!submitError && pin.length === 0}
                  />
                  <p className="text-center text-xs text-muted-foreground">Enter your PIN to authorise</p>
                </div>
              )}
            </div>
          )}

          {submitError && <Notice tone="danger" title="Not submitted">{submitError}</Notice>}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button variant="ghost" onClick={() => setPhase("review")} disabled={phase === "submitting"}>
              <ArrowLeft className="size-4" />
              Back
            </Button>
            <Button
              onClick={run}
              disabled={!agreed || phase === "submitting" || (needsPin && (pin.length !== 4 || !pinStatus?.isSet || !!pinStatus.lockedUntil))}
            >
              {phase === "submitting" ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Submitting…
                </>
              ) : (
                <>
                  <ShieldCheck className="size-4" />
                  Authorise {noun}
                </>
              )}
            </Button>
          </div>
        </>
      )}

      {needsPin && <PinDialog open={pinDialogOpen} onOpenChange={setPinDialogOpen} hasPin={!!pinStatus?.isSet} />}
    </div>
  );
}

function Party({ label, title, lines }: { label: string; title: string; lines: string[] }) {
  return (
    <div className="min-w-0 rounded-xl border bg-card p-3">
      <p className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold text-foreground">{title}</p>
      {lines.filter(Boolean).map((l) => (
        <p key={l} className="truncate text-xs text-muted-foreground">
          {l}
        </p>
      ))}
    </div>
  );
}

function formatRate(rate: number) {
  return rate >= 1
    ? rate.toLocaleString("en-US", { maximumFractionDigits: 4 })
    : rate.toLocaleString("en-US", { maximumSignificantDigits: 4 });
}

function Breakdown({ request }: { request: TransactionRequest }) {
  const q = quoteRequest(request);
  const money = (minor: number, cur = q.currency) => formatMoney(minor, cur);

  if (request.kind === "send") {
    const bps = FEES_BPS.send[request.recipient.type];
    return (
      <>
        <SummaryRow label="You send" value={money(q.amountMinor)} />
        <SummaryRow
          label="Transfer fee"
          value={money(q.feeMinor)}
          sub={bps === 0 ? "Free to Eminent Wallet users" : `${bps / 100}% bank transfer fee`}
        />
        <SummaryRow
          label="Exchange rate"
          value={q.currency === q.destCurrency ? "No conversion" : `1 ${q.currency} = ${formatRate(q.fxRate)} ${q.destCurrency}`}
          sub={
            q.currency === q.destCurrency
              ? undefined
              : `${money(q.amountMinor)} × ${formatRate(q.fxRate)} · indicative rate`
          }
        />
        <SummaryRow label="Recipient gets" value={money(q.destAmountMinor, q.destCurrency)} />
        <SummaryRow label="Total deducted" value={money(q.totalMinor)} strong />
      </>
    );
  }

  if (request.kind === "withdrawal") {
    return (
      <>
        <SummaryRow label="Withdrawal amount" value={money(q.amountMinor)} />
        <SummaryRow label="Withdrawal fee" value={money(q.feeMinor)} sub={`${FEES_BPS.withdrawal.bank / 100}% of the amount`} />
        <SummaryRow label="Arrives in your bank" value={money(q.destAmountMinor)} />
        <SummaryRow label="Total deducted" value={money(q.totalMinor)} strong />
      </>
    );
  }

  const bps = FEES_BPS.deposit[request.method];
  return (
    <>
      <SummaryRow label="Deposit amount" value={money(q.amountMinor)} sub={`Charged to your ${METHOD_LABELS[request.method]?.toLowerCase()}`} />
      <SummaryRow label="Funding fee" value={money(q.feeMinor)} sub={bps === 0 ? "No fee for bank transfers" : `${bps / 100}% of the amount`} />
      <SummaryRow label="Credited to your wallet" value={money(q.destAmountMinor)} strong />
    </>
  );
}

function ResultView({
  outcome,
  tx,
  noun,
  outgoing,
}: {
  outcome: Outcome;
  tx: SubmitResult["transaction"];
  noun: string;
  outgoing: boolean;
}) {
  const ref = tx?.reference ?? null;

  const content = {
    provider_required: {
      icon: PlugZap,
      title: "Payment provider connection required",
      body: `No money has moved. This ${noun} is saved as a Draft and won't be sent until a payment provider is connected to Eminent Wallet.`,
    },
    submitted: {
      icon: Hourglass,
      title: "Submitted to the test provider",
      body: `The test provider received your ${noun}. It's Processing and has not settled — no funds have moved.${
        outgoing ? " The total is on hold in your Pending balance." : ""
      }`,
    },
    provider_timeout: {
      icon: Hourglass,
      title: "Saved as Processing",
      body: `Don't submit this ${noun} again. It stays Processing until the provider confirms it.`,
    },
    client_timeout: {
      icon: Hourglass,
      title: "Still waiting for a response",
      body: `We haven't heard back yet, so this ${noun} may still be processing. Check its status before trying again — checking won't create a duplicate.`,
    },
    insufficient_funds: { icon: PlugZap, title: "", body: "" },
    kyc_required: { icon: PlugZap, title: "", body: "" },
    pin_not_set: { icon: PlugZap, title: "", body: "" },
    pin_invalid: { icon: PlugZap, title: "", body: "" },
    pin_locked: { icon: PlugZap, title: "", body: "" },
    recipient_not_found: { icon: PlugZap, title: "", body: "" },
    error: { icon: PlugZap, title: "", body: "" },
  }[outcome];

  return (
    <div className="space-y-4">
      {outcome === "provider_timeout" && (
        <Notice tone="warning" title="The payment provider didn't respond in time">
          We stopped waiting after a few seconds. Your {noun} was recorded but its outcome isn't confirmed yet.
        </Notice>
      )}
      {outcome === "client_timeout" && (
        <Notice tone="warning" title="No response from the payment provider yet">
          The request is taking longer than expected.
        </Notice>
      )}

      <div className="flex flex-col items-center rounded-2xl border p-6 text-center">
        <span
          className={cn(
            "flex size-12 items-center justify-center rounded-full",
            outcome === "provider_required" ? "bg-muted text-foreground" : "bg-warning/25 text-warning-foreground",
          )}
        >
          <content.icon className="size-5" />
        </span>
        <h3 className="mt-3 text-lg font-semibold text-foreground">{content.title}</h3>
        {tx && <StatusBadge status={tx.status} className="mt-2" />}
        <p className="mt-3 max-w-sm text-sm text-muted-foreground">{content.body}</p>
        {ref && (
          <p className="mt-3 font-mono text-[11px] text-muted-foreground">
            Reference <span className="text-foreground">{ref}</span>
          </p>
        )}
      </div>
    </div>
  );
}
