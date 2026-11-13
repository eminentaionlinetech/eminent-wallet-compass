import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { isUnlocked, testAccountNumber } from "./kyc";
import { fetchTier } from "./kyc.server";
import { fullName, recipientLookupSchema, type LookupResult } from "./recipients";
import { resolveRecipient } from "./recipients.server";
import { TEST_PARTNER_BANK, type VirtualAccount } from "./virtual-account";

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

function randomTestNumber(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `99${Array.from(bytes, (b) => (b % 10).toString()).join("")}`;
}

/**
 * Dedicated bank account number. Locked below Tier 1. Live needs a banking provider (none is
 * connected), so nothing is created there. Test stores a sandbox number that can't receive money.
 */
export const generateVirtualAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ environment: z.enum(["test", "live"]) }).parse(input))
  .handler(
    async ({
      data,
      context,
    }): Promise<{ outcome: "kyc_required" | "provider_required" | "error" } | { outcome: "generated"; account: VirtualAccount }> => {
      const tier = await fetchTier(context.supabase, context.userId, data.environment);
      if (!isUnlocked("account_number", tier)) return { outcome: "kyc_required" };
      if (data.environment === "live") return { outcome: "provider_required" };

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const readExisting = async () => {
        const { data: row } = await supabaseAdmin
          .from("virtual_accounts")
          .select("account_number, account_name, bank_name, environment, created_at")
          .eq("user_id", context.userId)
          .eq("environment", "test")
          .maybeSingle();
        return row;
      };

      let row = await readExisting();
      if (!row) {
        const { data: profile } = await context.supabase
          .from("profiles")
          .select("legal_first_name, legal_middle_name, legal_last_name")
          .eq("id", context.userId)
          .maybeSingle();
        const accountName = (profile && fullName(profile)) || "Eminent Wallet user";

        for (let attempt = 0; attempt < 4 && !row; attempt++) {
          const accountNumber = attempt === 0 ? await testAccountNumber(context.userId) : randomTestNumber();
          const { error } = await supabaseAdmin.from("virtual_accounts").insert({
            user_id: context.userId,
            environment: "test",
            account_number: accountNumber,
            account_name: accountName,
            bank_name: TEST_PARTNER_BANK,
            provider: "sandbox",
          });
          if (error && error.code !== "23505") {
            console.error("virtual account insert failed", error.code);
            return { outcome: "error" };
          }
          // 23505: either this user already has one (another tab won) or the number is taken.
          row = await readExisting();
        }
      }
      if (!row) return { outcome: "error" };

      return {
        outcome: "generated",
        account: {
          accountNumber: row.account_number,
          accountName: row.account_name,
          bankName: row.bank_name,
          environment: "test",
          createdAt: row.created_at,
        },
      };
    },
  );
