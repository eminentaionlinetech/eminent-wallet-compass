import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import {
  identitySubmissionSchema,
  isUnlocked,
  livenessSubmissionSchema,
  maskId,
  normalizeId,
  testAccountNumber,
  type IdStatus,
  type LivenessStatus,
  type MaskedDocument,
} from "./kyc";
import { fetchTier } from "./kyc.server";

/**
 * Records an identity-number check. Raw numbers live only in this request: only masks are stored
 * and nothing here logs them. Live needs a verification provider (none is connected), so Live
 * submissions are saved as "provider_required". Test simulates the provider's answer.
 */
export const submitIdentity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => identitySubmissionSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ ok: boolean; status: IdStatus; documents: MaskedDocument[] }> => {
    const documents: MaskedDocument[] = data.documents.map((d) => ({
      type: d.type,
      masked: maskId(normalizeId(d.type, d.number)),
    }));
    const status: IdStatus = data.environment === "live" ? "provider_required" : data.testOutcome;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("kyc_verifications").upsert(
      {
        user_id: context.userId,
        environment: data.environment,
        country: data.country,
        id_documents: documents,
        id_status: status,
        id_submitted_at: new Date().toISOString(),
      },
      { onConflict: "user_id,environment" },
    );
    if (error) {
      console.error("identity submission failed", error.code);
      return { ok: false, status: "not_started", documents: [] };
    }
    return { ok: true, status, documents };
  });

/**
 * Face Liveness Check. Live is the hook for a licensed biometric SDK; until one is connected it
 * records "provider_required". Test records the simulated capture result.
 */
export const submitLiveness = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => livenessSubmissionSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ ok: boolean; status: LivenessStatus; reason?: "identity_required" }> => {
    const status: LivenessStatus = data.environment === "live" ? "provider_required" : data.testOutcome;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("kyc_verifications")
      .update({ liveness_status: status, liveness_checked_at: new Date().toISOString() })
      .eq("user_id", context.userId)
      .eq("environment", data.environment)
      .select("user_id")
      .maybeSingle();
    if (error) {
      console.error("liveness submission failed", error.code);
      return { ok: false, status: "not_started" };
    }
    if (!row) return { ok: false, status: "not_started", reason: "identity_required" };
    return { ok: true, status };
  });

/** Test mode only: clears the test verification so testers can see the locked state again. */
export const resetTestVerification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("kyc_verifications")
      .delete()
      .eq("user_id", context.userId)
      .eq("environment", "test");
    if (error) {
      console.error("reset verification failed", error.code);
      return { ok: false };
    }
    return { ok: true };
  });

/**
 * Generate Account Number: locked below Tier 1. Test returns a sandbox number that can't receive
 * real money; Live needs a banking provider, which isn't connected yet.
 */
export const generateAccountNumber = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ environment: z.enum(["test", "live"]) }).parse(input))
  .handler(
    async ({
      data,
      context,
    }): Promise<
      | { outcome: "kyc_required" | "provider_required" }
      | { outcome: "generated"; accountNumber: string; bankName: string; accountName: string }
    > => {
      const tier = await fetchTier(context.supabase, context.userId, data.environment);
      if (!isUnlocked("account_number", tier)) return { outcome: "kyc_required" };
      if (data.environment === "live") return { outcome: "provider_required" };

      const { data: profile } = await context.supabase
        .from("profiles")
        .select("legal_first_name, legal_last_name")
        .eq("id", context.userId)
        .maybeSingle();
      const name = [profile?.legal_first_name, profile?.legal_last_name].filter(Boolean).join(" ") || "Eminent Wallet user";
      return {
        outcome: "generated",
        accountNumber: await testAccountNumber(context.userId),
        bankName: "Eminent Sandbox Bank (test)",
        accountName: name,
      };
    },
  );
