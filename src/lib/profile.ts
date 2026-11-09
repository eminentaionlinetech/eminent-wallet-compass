import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type KycStatus = Database["public"]["Enums"]["kyc_status"];

export const KYC_LABELS: Record<KycStatus, string> = {
  not_started: "Not Started",
  pending: "Pending review",
  verified: "Verified",
  rejected: "Action needed",
};

export const profileQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const rolesQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["roles", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId);
      if (error) throw error;
      return data.map((r) => r.role);
    },
  });

export function displayName(p: Pick<Profile, "legal_first_name" | "legal_last_name"> | null | undefined) {
  return [p?.legal_first_name, p?.legal_last_name].filter(Boolean).join(" ");
}
