import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { isUnlocked } from "./kyc";
import { fetchTier } from "./kyc.server";
import { startTestProvisioning } from "./provisioning.server";
import { recipientLookupSchema, type LookupResult } from "./recipients";
import { resolveRecipient } from "./recipients.server";

/**
 * Wallet-to-wallet recipient lookup. Senders must be Tier 1 in the current mode. Returns the
 * recipient's legal name and tier only — never their phone, email or internal id.
 */
export const lookupRecipient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => recipientLookupSchema.parse(input))
  .handler(async ({ data, context }): Promise<LookupResult> => {
    const tier = await fetchTier(context.supabase, context.userId, data.environment);
    if (!isUnlocked("send", tier)) return { outcome: "kyc_required" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await resolveRecipient(supabaseAdmin, {
      callerId: context.userId,
      environment: data.environment,
      by: data.by,
      value: data.value,
    });
    if (result.outcome !== "found") return { outcome: result.outcome };
    return { outcome: "found", recipient: result.recipient };
  });

/**
 * Keeps the caller's automatic account-number job moving. Nobody can request a number directly:
 * this only starts a job for a verified Test user who is missing one, and finishes a job that is
 * due. Live returns "provider_required" until a banking provider is connected.
 */
export const syncAccountProvisioning = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ environment: z.enum(["test", "live"]) }).parse(input))
  .handler(async ({ data, context }): Promise<{ outcome: "kyc_required" | "provider_required" | "ok" | "error" }> => {
    const tier = await fetchTier(context.supabase, context.userId, data.environment);
    if (!isUnlocked("account_number", tier)) return { outcome: "kyc_required" };
    if (data.environment === "live") return { outcome: "provider_required" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: account }, { data: job }] = await Promise.all([
      supabaseAdmin.from("virtual_accounts").select("user_id").eq("user_id", context.userId).eq("environment", "test").maybeSingle(),
      supabaseAdmin.from("account_provisioning").select("status").eq("user_id", context.userId).eq("environment", "test").maybeSingle(),
    ]);
    if (!account && !job) await startTestProvisioning(supabaseAdmin, context.userId);

    const { error } = await supabaseAdmin.rpc("complete_account_provisioning", { _user_id: context.userId });
    if (error) {
      console.error("provisioning completion failed", error.code);
      return { outcome: "error" };
    }
    return { outcome: "ok" };
  });
