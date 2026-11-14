import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

import type { AppMode } from "./nav";
import type { AccountProvisioning, EmailStatus, ProvisioningStatus } from "./provisioning";

export type VirtualAccount = {
  accountNumber: string;
  accountName: string;
  bankName: string;
  environment: AppMode;
  createdAt: string;
};

/** Must match the bank name in the complete_account_provisioning SQL function. */
export const TEST_PARTNER_BANK = "Eminent Sandbox Bank (test)";

export const virtualAccountQueryOptions = (userId: string, environment: AppMode) =>
  queryOptions({
    queryKey: ["virtual-account", userId, environment],
    queryFn: async (): Promise<VirtualAccount | null> => {
      const { data, error } = await supabase
        .from("virtual_accounts")
        .select("account_number, account_name, bank_name, environment, created_at")
        .eq("user_id", userId)
        .eq("environment", environment)
        .eq("status", "active")
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        accountNumber: data.account_number,
        accountName: data.account_name,
        bankName: data.bank_name,
        environment: data.environment as AppMode,
        createdAt: data.created_at,
      };
    },
  });

export const provisioningQueryOptions = (userId: string, environment: AppMode) =>
  queryOptions({
    queryKey: ["account-provisioning", userId, environment],
    queryFn: async (): Promise<AccountProvisioning | null> => {
      const { data, error } = await supabase
        .from("account_provisioning")
        .select("status, email, email_status, requested_at, ready_at, completed_at")
        .eq("user_id", userId)
        .eq("environment", environment)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        status: data.status as ProvisioningStatus,
        email: data.email,
        emailStatus: data.email_status as EmailStatus,
        requestedAt: data.requested_at,
        readyAt: data.ready_at,
        completedAt: data.completed_at,
      };
    },
  });

/** "9912345678" → "991 234 5678" for easier reading aloud. */
export function formatAccountNumber(n: string): string {
  const d = n.replace(/\D/g, "");
  return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : d;
}
