import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { setPinSchema, type SetPinResult } from "./security";

/** Sets a first PIN, or changes it when the current PIN is given. The PIN is hashed in the database. */
export const setTransactionPin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => setPinSchema.parse(input))
  .handler(async ({ data, context }): Promise<SetPinResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: res, error } = await supabaseAdmin.rpc("set_transaction_pin", {
      _user_id: context.userId,
      _pin: data.pin,
      _current_pin: (data.currentPin ?? null) as string,
    });
    if (error || !res) {
      console.error("set pin failed", error?.code);
      return { result: "error" };
    }
    const r = res as { result: string; attempts_left?: number; locked_until?: string };
    if (r.result === "set" || r.result === "changed") return { result: r.result };
    if (r.result === "invalid_current") return { result: "invalid_current", attemptsLeft: r.attempts_left ?? 0 };
    if (r.result === "locked") return { result: "locked", lockedUntil: r.locked_until ?? new Date().toISOString() };
    return { result: "invalid_format" };
  });
