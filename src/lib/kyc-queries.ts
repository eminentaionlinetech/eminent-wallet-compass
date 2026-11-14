import { queryOptions, useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

import { useApp } from "./app-context";
import { useAuth } from "./auth";
import type { FailureReason, IdStatus, KycTier, LivenessStatus, MaskedDocument } from "./kyc";
import type { AppMode } from "./nav";

export type KycVerification = {
  country: string;
  idDocuments: MaskedDocument[];
  idStatus: IdStatus;
  livenessStatus: LivenessStatus;
  tier: KycTier;
  idSubmittedAt: string | null;
  livenessCheckedAt: string | null;
  failureReason: FailureReason | null;
};

export const kycQueryOptions = (userId: string, environment: AppMode) =>
  queryOptions({
    queryKey: ["kyc", userId, environment],
    queryFn: async (): Promise<KycVerification | null> => {
      const { data, error } = await supabase
        .from("kyc_verifications")
        .select("country, id_documents, id_status, liveness_status, tier, id_submitted_at, liveness_checked_at, failure_reason")
        .eq("user_id", userId)
        .eq("environment", environment)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        country: data.country,
        idDocuments: (data.id_documents as MaskedDocument[] | null) ?? [],
        idStatus: data.id_status as IdStatus,
        livenessStatus: data.liveness_status as LivenessStatus,
        tier: (data.tier ?? 0) as KycTier,
        idSubmittedAt: data.id_submitted_at,
        livenessCheckedAt: data.liveness_checked_at,
        failureReason: (data.failure_reason as FailureReason | null) ?? null,
      };
    },
  });

export type PinStatus = { isSet: boolean; lockedUntil: string | null; updatedAt: string | null };

export const pinStatusQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["pin-status", userId],
    queryFn: async (): Promise<PinStatus> => {
      const { data, error } = await supabase
        .from("transaction_pins")
        .select("locked_until, updated_at")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      const locked = data?.locked_until && new Date(data.locked_until) > new Date() ? data.locked_until : null;
      return { isSet: !!data, lockedUntil: locked, updatedAt: data?.updated_at ?? null };
    },
  });

/** The signed-in user's verification for the current Test/Live mode. */
export function useKyc() {
  const { mode } = useApp();
  const { user } = useAuth();
  const query = useQuery({ ...kycQueryOptions(user?.id ?? "", mode), enabled: !!user });
  return { ...query, tier: (query.data?.tier ?? 0) as KycTier, mode };
}

export function usePinStatus() {
  const { user } = useAuth();
  return useQuery({ ...pinStatusQueryOptions(user?.id ?? ""), enabled: !!user });
}
