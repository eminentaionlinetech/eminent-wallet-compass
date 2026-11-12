import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import type { KycTier } from "./kyc";
import type { PinCheck } from "./security";

/** Reads the caller's tier for an environment through their own session (RLS applies). */
export async function fetchTier(
  supabase: SupabaseClient<Database>,
  userId: string,
  environment: "test" | "live",
): Promise<KycTier> {
  const { data, error } = await supabase
    .from("kyc_verifications")
    .select("tier")
    .eq("user_id", userId)
    .eq("environment", environment)
    .maybeSingle();
  if (error) throw new Error("Couldn't read verification status");
  return ((data?.tier ?? 0) as KycTier);
}

/** Checks a transaction PIN with the service-role-only SQL function (counts wrong tries). */
export async function checkPin(userId: string, pin: string | undefined): Promise<PinCheck> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("verify_transaction_pin", { _user_id: userId, _pin: pin ?? "" });
  if (error || !data) throw new Error("Couldn't check the PIN");
  const r = data as { result: string; attempts_left?: number; locked_until?: string };
  if (r.result === "ok") return { result: "ok" };
  if (r.result === "not_set") return { result: "not_set" };
  if (r.result === "locked") return { result: "locked", lockedUntil: r.locked_until ?? new Date().toISOString() };
  return { result: "invalid", attemptsLeft: r.attempts_left ?? 0 };
}
