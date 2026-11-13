import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { isUnlocked } from "./kyc";
import { checkPin, fetchTier } from "./kyc.server";
import {
  initialStatus,
  methodOf,
  needsAuthorisation,
  quoteRequest,
  submitEnvelopeSchema,
  type SubmitResult,
  type TxStatus,
} from "./payments";
import { resolveRecipient } from "./recipients.server";
import { PROVIDER_TIMEOUT_MS, ProviderTimeoutError, sandboxSubmit, withTimeout } from "./payments.server";

type Row = {
  id: string;
  reference: string;
  status: TxStatus;
  provider_status: string | null;
  provider_reference: string | null;
  created_at: string;
};

function dto(row: Row): NonNullable<SubmitResult["transaction"]> {
  return {
    id: row.id,
    reference: row.reference,
    status: row.status,
    providerStatus: row.provider_status,
    providerReference: row.provider_reference,
    createdAt: row.created_at,
  };
}

function outcomeFor(row: Row): SubmitResult["outcome"] {
  if (row.provider_status === "not_connected") return "provider_required";
  if (row.provider_status === "timeout") return "provider_timeout";
  return "submitted";
}

/**
 * Records a wallet transaction. Amounts, fees and FX are recomputed here from the request. Live
 * transactions are saved as Draft (no payment provider is connected). Test transactions are sent
 * to the sandbox provider and stay Processing — they are never marked as completed here.
 */
export const submitTransaction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => submitEnvelopeSchema.parse(input))
  .handler(async ({ data, context }): Promise<SubmitResult> => {
    const { request, environment, idempotencyKey } = data;
    const q = quoteRequest(request);
    const { status, providerStatus } = initialStatus(environment);

    // Transfers and withdrawals: Tier 1 verification for this environment, then the PIN.
    if (needsAuthorisation(request.kind)) {
      const tier = await fetchTier(context.supabase, context.userId, environment);
      if (!isUnlocked(request.kind === "send" ? "send" : "withdraw", tier)) {
        return { outcome: "kyc_required", transaction: null };
      }
      const pin = await checkPin(context.userId, data.pin);
      if (pin.result === "not_set") return { outcome: "pin_not_set", transaction: null };
      if (pin.result === "invalid") return { outcome: "pin_invalid", transaction: null, pin: { attemptsLeft: pin.attemptsLeft } };
      if (pin.result === "locked") return { outcome: "pin_locked", transaction: null, pin: { lockedUntil: pin.lockedUntil } };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Wallet transfers: re-check the recipient now and store the name from their account.
    let counterparty: Record<string, string>;
    if (request.kind === "send" && request.recipient.type === "wallet") {
      const found = await resolveRecipient(supabaseAdmin, {
        callerId: context.userId,
        environment,
        by: "wallet_id",
        value: request.recipient.walletId,
      });
      if (found.outcome !== "found") return { outcome: "recipient_not_found", transaction: null };
      counterparty = {
        type: "wallet",
        name: found.recipient.name,
        walletId: found.recipient.walletId,
        ...(found.recipient.username ? { username: found.recipient.username } : {}),
      };
    } else {
      counterparty =
        request.kind === "send"
          ? request.recipient
          : request.kind === "withdrawal"
            ? request.destination
            : { type: "funding", method: request.method };
    }

    const { data: row, error } = await supabaseAdmin.rpc("create_wallet_transaction", {
      _user_id: context.userId,
      _environment: environment,
      _type: request.kind,
      _status: status,
      _currency: q.currency,
      _amount_minor: q.amountMinor,
      _fee_minor: q.feeMinor,
      _total_minor: q.totalMinor,
      _dest_currency: q.destCurrency,
      _fx_rate: q.fxRate,
      _dest_amount_minor: q.destAmountMinor,
      _method: methodOf(request),
      _counterparty: counterparty,
      _note: (request.kind === "send" && request.note ? request.note : null) as string,
      _provider_status: providerStatus,
      _idempotency_key: idempotencyKey,
    });

    if (error || !row) {
      if (error?.message.includes("insufficient_funds")) {
        return { outcome: "insufficient_funds", transaction: null };
      }
      console.error("create_wallet_transaction failed", error);
      return { outcome: "error", transaction: null };
    }

    const tx = row as Row;

    // Live (no provider) or a retry of a request that was already handed to the provider.
    if (environment === "live" || tx.provider_status !== "submitted" || tx.provider_reference) {
      return { outcome: outcomeFor(tx), transaction: dto(tx) };
    }

    try {
      const { reference } = await withTimeout(sandboxSubmit(data.testScenario), PROVIDER_TIMEOUT_MS);
      const { data: updated } = await supabaseAdmin
        .from("wallet_transactions")
        .update({ provider_status: "accepted", provider_reference: reference })
        .eq("id", tx.id)
        .select("id, reference, status, provider_status, provider_reference, created_at")
        .single();
      return { outcome: "submitted", transaction: dto((updated as Row | null) ?? tx) };
    } catch (err) {
      if (!(err instanceof ProviderTimeoutError)) console.error("sandbox provider failed", err);
      const { data: updated } = await supabaseAdmin
        .from("wallet_transactions")
        .update({ provider_status: "timeout" })
        .eq("id", tx.id)
        .select("id, reference, status, provider_status, provider_reference, created_at")
        .single();
      return { outcome: "provider_timeout", transaction: dto((updated as Row | null) ?? tx) };
    }
  });
