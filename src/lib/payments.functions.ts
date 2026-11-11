import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import {
  initialStatus,
  methodOf,
  quoteRequest,
  submitEnvelopeSchema,
  type SubmitResult,
  type TxStatus,
} from "./payments";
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

    const counterparty =
      request.kind === "send"
        ? request.recipient
        : request.kind === "withdrawal"
          ? request.destination
          : { type: "funding", method: request.method };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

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
