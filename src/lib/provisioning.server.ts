import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { ACCOUNT_EMAIL_DELIVERY_ENABLED, TEST_PROVISIONING_SECONDS } from "./provisioning";

/**
 * Starts the sandbox account-number job for a verified Test user (no-op if one exists).
 * Live has no banking provider connected, so it never starts a job.
 */
export async function startTestProvisioning(admin: SupabaseClient<Database>, userId: string): Promise<boolean> {
  const { data: u, error: userError } = await admin.auth.admin.getUserById(userId);
  const email = u?.user?.email;
  if (userError || !email) {
    console.error("provisioning: no email for user");
    return false;
  }
  const { error } = await admin.from("account_provisioning").upsert(
    {
      user_id: userId,
      environment: "test",
      provider: "sandbox",
      email,
      email_status: ACCOUNT_EMAIL_DELIVERY_ENABLED ? "pending" : "not_configured",
      ready_at: new Date(Date.now() + TEST_PROVISIONING_SECONDS * 1000).toISOString(),
    },
    { onConflict: "user_id,environment", ignoreDuplicates: true },
  );
  if (error) {
    console.error("provisioning start failed", error.code);
    return false;
  }
  return true;
}
