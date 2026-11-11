import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import type { Database } from "@/integrations/supabase/types";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { AUDIT_ACTIONS, summariseAudit, type AdminOverview } from "./admin";

type AuthedSupabase = SupabaseClient<Database>;

/** Checks the caller's admin role with their own session (never the admin client). */
async function assertAdmin(supabase: AuthedSupabase, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || data !== true) throw new Error("Forbidden: admin access required");
}

export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ environment: z.enum(["test", "live"]) }).parse(input))
  .handler(async ({ data, context }): Promise<AdminOverview> => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const env = data.environment;

    const now = Date.now();
    const weekAgo = new Date(now - 7 * 86_400_000).toISOString();
    const dayAgo = new Date(now - 86_400_000).toISOString();
    const startOfToday = new Date(new Date().setUTCHours(0, 0, 0, 0)).toISOString();

    const [profiles, totalUsers, roles, authUsers, txs, todayCount, failedCount, docs, pendingCount, audit7d, recent, audit24h, ...allTimeCounts] =
      await Promise.all([
        context.supabase
          .from("profiles")
          .select("id, legal_first_name, legal_last_name, account_type, kyc_status, setup_completed_at, created_at")
          .order("created_at", { ascending: false })
          .limit(100),
        context.supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabaseAdmin.from("user_roles").select("user_id, role"),
        supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 }),
        context.supabase.from("wallet_transactions").select("user_id").eq("environment", env).limit(5000),
        context.supabase
          .from("wallet_transactions")
          .select("id", { count: "exact", head: true })
          .eq("environment", env)
          .gte("created_at", startOfToday),
        context.supabase
          .from("wallet_transactions")
          .select("id", { count: "exact", head: true })
          .eq("environment", env)
          .eq("status", "failed"),
        context.supabase
          .from("kyc_documents")
          .select("id, user_id, document_type, file_name, submitted_at, profiles(legal_first_name, legal_last_name, account_type)")
          .eq("status", "pending")
          .order("submitted_at", { ascending: true })
          .limit(50),
        context.supabase.from("kyc_documents").select("id", { count: "exact", head: true }).eq("status", "pending"),
        context.supabase.from("audit_logs").select("action, created_at").gte("created_at", weekAgo).limit(5000),
        context.supabase
          .from("audit_logs")
          .select("id, action, actor_id, target_type, environment, created_at")
          .order("created_at", { ascending: false })
          .limit(10),
        context.supabase.from("audit_logs").select("id", { count: "exact", head: true }).gte("created_at", dayAgo),
        ...AUDIT_ACTIONS.map((a) =>
          context.supabase.from("audit_logs").select("id", { count: "exact", head: true }).eq("action", a.action),
        ),
      ]);

    const firstError = [profiles, roles, txs, docs, audit7d, recent].find((r) => r.error)?.error ?? authUsers.error;
    if (firstError) {
      console.error("admin overview failed", firstError);
      throw new Error("Couldn't load the admin overview");
    }

    const emails = new Map<string, { email: string | null; lastSignInAt: string | null }>();
    for (const u of authUsers.data.users) {
      emails.set(u.id, { email: u.email ?? null, lastSignInAt: u.last_sign_in_at ?? null });
    }
    const rolesByUser = new Map<string, string[]>();
    for (const r of roles.data ?? []) rolesByUser.set(r.user_id, [...(rolesByUser.get(r.user_id) ?? []), r.role]);
    const txByUser = new Map<string, number>();
    for (const t of txs.data ?? []) txByUser.set(t.user_id, (txByUser.get(t.user_id) ?? 0) + 1);

    const nameOf = (p: { legal_first_name: string | null; legal_last_name: string | null } | null) =>
      [p?.legal_first_name, p?.legal_last_name].filter(Boolean).join(" ");

    const allTime: Record<string, number> = {};
    AUDIT_ACTIONS.forEach((a, i) => (allTime[a.action] = allTimeCounts[i]?.count ?? 0));

    return {
      environment: env,
      stats: {
        totalUsers: totalUsers.count ?? profiles.data?.length ?? 0,
        pendingKyc: pendingCount.count ?? 0,
        transactionsToday: todayCount.count ?? 0,
        failedTransactions: failedCount.count ?? 0,
        auditEvents24h: audit24h.count ?? 0,
      },
      users: (profiles.data ?? []).map((p) => ({
        id: p.id,
        name: nameOf(p) || "Setup not finished",
        email: emails.get(p.id)?.email ?? null,
        accountType: p.account_type,
        kycStatus: p.kyc_status,
        roles: rolesByUser.get(p.id) ?? [],
        setupComplete: !!p.setup_completed_at,
        joinedAt: p.created_at,
        lastSignInAt: emails.get(p.id)?.lastSignInAt ?? null,
        transactionCount: txByUser.get(p.id) ?? 0,
      })),
      pendingDocuments: (docs.data ?? []).map((d) => {
        const profile = Array.isArray(d.profiles) ? d.profiles[0] : d.profiles;
        return {
          id: d.id,
          userId: d.user_id,
          userName: nameOf(profile ?? null) || "Unnamed customer",
          email: emails.get(d.user_id)?.email ?? null,
          accountType: profile?.account_type ?? null,
          documentType: d.document_type,
          fileName: d.file_name,
          submittedAt: d.submitted_at,
        };
      }),
      auditMetrics: summariseAudit(audit7d.data ?? [], allTime, now),
      recentEvents: (recent.data ?? []).map((e) => ({
        id: e.id,
        action: e.action,
        actor: e.actor_id ? (emails.get(e.actor_id)?.email ?? "Unknown user") : "System",
        targetType: e.target_type,
        environment: e.environment,
        createdAt: e.created_at,
      })),
    };
  });

export const reviewKycDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        documentId: z.string().uuid(),
        decision: z.enum(["approved", "rejected"]),
        note: z.string().trim().max(500).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Only a still-pending document can be reviewed, so two admins can't both decide it.
    const { data: doc, error } = await supabaseAdmin
      .from("kyc_documents")
      .update({
        status: data.decision,
        review_note: data.note || null,
        reviewed_by: context.userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", data.documentId)
      .eq("status", "pending")
      .select("id, user_id")
      .maybeSingle();

    if (error) {
      console.error("kyc review failed", error);
      return { ok: false as const, reason: "error" as const };
    }
    if (!doc) return { ok: false as const, reason: "already_reviewed" as const };

    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({ kyc_status: data.decision === "approved" ? "verified" : "rejected" })
      .eq("id", doc.user_id);
    if (profileError) console.error("kyc profile update failed", profileError);

    return { ok: true as const };
  });
