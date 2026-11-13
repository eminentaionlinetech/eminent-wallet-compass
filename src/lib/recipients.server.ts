import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import type { KycTier } from "./kyc";
import { fullName, normalizeHandle, type LookupMethod, type LookupResult } from "./recipients";

/**
 * Finds a wallet-to-wallet recipient with the service-role client. Callers must have verified the
 * sender (signed in, Tier 1) first. Only finished accounts can receive.
 */
export async function resolveRecipient(
  admin: SupabaseClient<Database>,
  input: { callerId: string; environment: "test" | "live"; by: LookupMethod; value: string },
): Promise<LookupResult & { userId?: string }> {
  const norm = normalizeHandle(input.by, input.value);
  if (!norm.ok) return { outcome: "invalid" };

  const column = input.by === "wallet_id" ? "wallet_id" : input.by === "username" ? "username" : "phone_key";
  const { data, error } = await admin
    .from("profiles")
    .select("id, wallet_id, username, legal_first_name, legal_middle_name, legal_last_name")
    .eq(column, norm.value)
    .not("setup_completed_at", "is", null)
    .limit(2);
  if (error) {
    console.error("recipient lookup failed", error.code);
    return { outcome: "error" };
  }
  if (!data || data.length === 0) return { outcome: "not_found" };
  if (data.length > 1) return { outcome: "ambiguous" };

  const p = data[0]!;
  if (p.id === input.callerId) return { outcome: "self" };
  if (!p.wallet_id) return { outcome: "not_found" };

  const { data: kyc } = await admin
    .from("kyc_verifications")
    .select("tier")
    .eq("user_id", p.id)
    .eq("environment", input.environment)
    .maybeSingle();

  return {
    outcome: "found",
    userId: p.id,
    recipient: {
      walletId: p.wallet_id,
      name: fullName(p) || "Eminent Wallet user",
      username: p.username,
      tier: ((kyc?.tier ?? 0) as KycTier),
    },
  };
}
