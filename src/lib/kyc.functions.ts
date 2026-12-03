import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import {
  identitySubmissionSchema,
  livenessSubmissionSchema,
  maskId,
  normalizeId,
  testDecisionSchema,
  type FailureReason,
  type IdStatus,
  type LivenessStatus,
  type MaskedDocument,
  type VerificationStage,
} from "./kyc";
import { startTestProvisioning } from "./provisioning.server";

/**
 * Records government ID numbers. Raw numbers live only in this request: only masks are stored
 * and nothing here logs them. Submitting (again) starts a fresh check, so the selfie is cleared.
 * Live has no KYC provider connected, so it is saved as "provider_required" and can't be approved.
 */
export const submitIdentity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => identitySubmissionSchema.parse(input))
  .handler(
    async ({ data, context }): Promise<{ ok: boolean; status: IdStatus; reason?: "already_verified" | "error" }> => {
      const documents: MaskedDocument[] = data.documents.map((d) => ({
        type: d.type,
        masked: maskId(normalizeId(d.type, d.number)),
      }));
      const status: IdStatus = data.environment === "live" ? "provider_required" : "pending";

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: existing } = await supabaseAdmin
        .from("kyc_verifications")
        .select("id_status")
        .eq("user_id", context.userId)
        .eq("environment", data.environment)
        .maybeSingle();
      if (existing?.id_status === "verified") return { ok: false, status: "verified", reason: "already_verified" };

      const { error } = await supabaseAdmin.from("kyc_verifications").upsert(
        {
          user_id: context.userId,
          environment: data.environment,
          country: data.country,
          id_documents: documents,
          id_status: status,
          id_submitted_at: new Date().toISOString(),
          liveness_status: "not_started",
          liveness_checked_at: null,
          failure_reason: null,
          decided_at: null,
        },
        { onConflict: "user_id,environment" },
      );
      if (error) {
        console.error("identity submission failed", error.code);
        return { ok: false, status: "not_started", reason: "error" };
      }
      return { ok: true, status };
    },
  );

/**
 * Face Liveness selfie. Test records a simulated capture; Live is the hook for a licensed
 * biometric SDK and records "provider_required" until one is connected. Either way the account
 * then waits for the automated decision — the browser never says whether it passed.
 */
export const submitLiveness = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => livenessSubmissionSchema.parse(input))
  .handler(
    async ({ data, context }): Promise<{ ok: boolean; status: LivenessStatus; reason?: "identity_required" | "error" }> => {
      const status: LivenessStatus = data.environment === "live" ? "provider_required" : "captured";
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: row, error } = await supabaseAdmin
        .from("kyc_verifications")
        .update({ liveness_status: status, liveness_checked_at: new Date().toISOString() })
        .eq("user_id", context.userId)
        .eq("environment", data.environment)
        .in("id_status", ["pending", "provider_required"])
        .select("user_id")
        .maybeSingle();
      if (error) {
        console.error("liveness submission failed", error.code);
        return { ok: false, status: "not_started", reason: "error" };
      }
      if (!row) return { ok: false, status: "not_started", reason: "identity_required" };
      return { ok: true, status };
    },
  );

/**
 * Test mode only: stands in for the KYC provider's decision on a "Verifying Identity" account.
 * A valid result verifies the account and starts automatic account-number provisioning.
 */
export const decideTestVerification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => testDecisionSchema.parse(input))
  .handler(
    async ({ data, context }): Promise<{ ok: boolean; stage: VerificationStage; reason?: FailureReason | "not_verifying" | "error" }> => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const decidedAt = new Date().toISOString();
      const update =
        data.outcome === "valid"
          ? { id_status: "verified", liveness_status: "passed", failure_reason: null, decided_at: decidedAt }
          : data.outcome === "invalid_id"
            ? { id_status: "failed", failure_reason: "invalid_id", decided_at: decidedAt }
            : { id_status: "failed", liveness_status: "failed", failure_reason: "mismatch", decided_at: decidedAt };

      // Only an account that is actually waiting for a decision can be decided.
      const { data: row, error } = await supabaseAdmin
        .from("kyc_verifications")
        .update(update)
        .eq("user_id", context.userId)
        .eq("environment", "test")
        .eq("id_status", "pending")
        .eq("liveness_status", "captured")
        .select("user_id")
        .maybeSingle();
      if (error) {
        console.error("test decision failed", error.code);
        return { ok: false, stage: "verifying", reason: "error" };
      }
      if (!row) return { ok: false, stage: "not_started", reason: "not_verifying" };
      if (data.outcome !== "valid") return { ok: true, stage: "failed", reason: data.outcome };

      await startTestProvisioning(supabaseAdmin, context.userId);
      return { ok: true, stage: "verified" };
    },
  );

/** Test mode only: clears the test verification and sandbox account so testers can start over. */
export const resetTestVerification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    for (const table of ["currency_accounts", "account_provisioning", "virtual_accounts", "kyc_verifications"] as const) {
      const { error } = await supabaseAdmin.from(table).delete().eq("user_id", context.userId).eq("environment", "test");
      if (error) {
        console.error("reset verification failed", table, error.code);
        return { ok: false };
      }
    }
    return { ok: true };
  });
