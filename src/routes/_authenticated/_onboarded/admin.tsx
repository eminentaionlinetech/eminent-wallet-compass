import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Check,
  FileCheck2,
  FileText,
  Loader2,
  Lock,
  Search,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { KycBadge } from "@/components/KycBadge";
import { PageHeader, SectionCard } from "@/components/shell/PageHeader";
import { Placeholder, PlaceholderRow } from "@/components/shell/Placeholder";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { DOCUMENT_TYPE_LABELS, auditLabel, type AdminOverview, type PendingKycDocument } from "@/lib/admin";
import { getAdminOverview, reviewKycDocument } from "@/lib/admin.functions";
import { useApp } from "@/lib/app-context";
import { rolesQueryOptions } from "@/lib/profile";
import { cn } from "@/lib/utils";
import { ACCOUNT_TYPE_LABELS } from "@/lib/validation";

export const Route = createFileRoute("/_authenticated/_onboarded/admin")({
  head: () => ({
    meta: [
      { title: "Admin · Eminent Wallet" },
      { name: "description", content: "Staff tools for managing users, KYC reviews and audit activity." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Admin · Eminent Wallet" },
      { property: "og:description", content: "Staff tools for managing users, KYC reviews and audit activity." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(rolesQueryOptions(context.user.id)),
  component: Admin,
  errorComponent: ({ error }) => (
    <div role="alert" className="py-16 text-center text-sm text-muted-foreground">
      {error instanceof Error ? error.message : "Something went wrong loading the admin area."}
    </div>
  ),
  notFoundComponent: () => <div className="py-16 text-center text-sm text-muted-foreground">Not found.</div>,
});

const dateFmt = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const dateTimeFmt = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function Admin() {
  const { user } = Route.useRouteContext();
  const { data: roles } = useSuspenseQuery(rolesQueryOptions(user.id));

  if (!roles.includes("admin")) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="max-w-sm text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-muted text-foreground">
            <Lock className="size-6" />
          </span>
          <h1 className="mt-5 text-xl font-semibold text-foreground">Admin access required</h1>
          <p className="mt-2 text-sm text-muted-foreground">This area is only available to Eminent Wallet staff.</p>
          <Link
            to="/"
            className="mt-6 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  return <AdminDashboard />;
}

function AdminDashboard() {
  const { mode } = useApp();
  const fetchOverview = useServerFn(getAdminOverview);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["admin-overview", mode],
    queryFn: () => fetchOverview({ data: { environment: mode } }),
    retry: 1,
  });

  const stats = [
    { label: "Customers", value: data?.stats.totalUsers, icon: Users },
    { label: "Pending KYC", value: data?.stats.pendingKyc, icon: FileCheck2, alert: (data?.stats.pendingKyc ?? 0) > 0 },
    {
      label: "Transactions today",
      value: data?.stats.transactionsToday,
      icon: ArrowLeftRight,
      sub: data ? `${data.stats.failedTransactions} failed in total` : undefined,
    },
    { label: "Audit events · 24h", value: data?.stats.auditEvents24h, icon: Activity },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Staff"
        title="Admin"
        description={`Users, verification and audit activity · ${mode === "live" ? "Live environment" : "Test environment"}`}
      />

      {isError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
          <p className="text-sm text-destructive">We couldn't load the admin overview.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-busy={isPending}>
        {stats.map((s) => (
          <SectionCard key={s.label}>
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <s.icon className="size-3.5" />
              {s.label}
            </p>
            {s.value === undefined ? (
              <Placeholder className="mt-3 h-7 w-16" />
            ) : (
              <p className={cn("mt-2 font-display text-2xl font-semibold tabular", s.alert ? "text-warning-foreground" : "text-foreground")}>
                {s.value.toLocaleString()}
              </p>
            )}
            {s.sub && <p className="mt-0.5 text-[11px] text-muted-foreground">{s.sub}</p>}
          </SectionCard>
        ))}
      </div>

      <UserManagement data={data} loading={isPending} />

      <div className="grid gap-4 lg:grid-cols-5">
        <PendingKyc data={data} loading={isPending} className="lg:col-span-3" />
        <RecentActivity data={data} loading={isPending} className="lg:col-span-2" />
      </div>

      <AuditMetrics data={data} loading={isPending} />
    </div>
  );
}

type SectionProps = { data: AdminOverview | undefined; loading: boolean; className?: string | undefined };

function LoadingRows({ count = 4 }: { count?: number }) {
  return (
    <div aria-busy="true" className="divide-y">
      {Array.from({ length: count }).map((_, i) => (
        <PlaceholderRow key={i} />
      ))}
    </div>
  );
}

function EmptyRow({ icon: Icon, title, body }: { icon: typeof Users; title: string; body: string }) {
  return (
    <div className="flex flex-col items-center py-8 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-[18px]" />
      </span>
      <p className="mt-2.5 text-sm font-semibold text-foreground">{title}</p>
      <p className="mt-0.5 max-w-xs text-xs text-muted-foreground">{body}</p>
    </div>
  );
}

function UserManagement({ data, loading }: SectionProps) {
  const [query, setQuery] = useState("");
  const users = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = data?.users ?? [];
    if (!q) return all;
    return all.filter((u) => [u.name, u.email, u.accountType, u.kycStatus].join(" ").toLowerCase().includes(q));
  }, [data, query]);

  return (
    <SectionCard
      title="User management"
      action={
        <label className="relative">
          <span className="sr-only">Search users</span>
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search users"
            maxLength={100}
            className="h-8 w-40 rounded-lg border bg-background pr-2 pl-8 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-56"
          />
        </label>
      }
    >
      {loading ? (
        <LoadingRows />
      ) : users.length === 0 ? (
        <EmptyRow icon={Users} title={query ? "No matching users" : "No users yet"} body="Customers appear here as soon as they register." />
      ) : (
        <div className="-mx-5 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                <th className="px-5 py-2 font-medium">Customer</th>
                <th className="px-3 py-2 font-medium">Account</th>
                <th className="px-3 py-2 font-medium">Verification</th>
                <th className="px-3 py-2 font-medium">Role</th>
                <th className="px-3 py-2 text-right font-medium">Transactions</th>
                <th className="px-5 py-2 text-right font-medium">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {users.map((u) => (
                <tr key={u.id} className="transition-colors hover:bg-muted/40">
                  <td className="px-5 py-3">
                    <p className="font-semibold text-foreground">{u.name}</p>
                    <p className="text-xs text-muted-foreground">{u.email ?? "No email"}</p>
                  </td>
                  <td className="px-3 py-3">
                    <p className="text-foreground">{ACCOUNT_TYPE_LABELS[u.accountType as keyof typeof ACCOUNT_TYPE_LABELS] ?? u.accountType}</p>
                    <p className="text-xs text-muted-foreground">{u.setupComplete ? "Setup complete" : "Setup pending"}</p>
                  </td>
                  <td className="px-3 py-3">
                    <KycBadge status={u.kycStatus} />
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase",
                        u.roles.includes("admin") ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                      )}
                    >
                      {u.roles.includes("admin") ? "Admin" : "Customer"}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular">{u.transactionCount}</td>
                  <td className="px-5 py-3 text-right">
                    <p className="text-foreground">{dateFmt(u.joinedAt)}</p>
                    <p className="text-xs text-muted-foreground">
                      {u.lastSignInAt ? `Last seen ${dateFmt(u.lastSignInAt)}` : "Never signed in"}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}

function PendingKyc({ data, loading, className }: SectionProps) {
  const [reviewing, setReviewing] = useState<{ doc: PendingKycDocument; decision: "approved" | "rejected" } | null>(null);
  const docs = data?.pendingDocuments ?? [];

  return (
    <SectionCard
      title="Pending KYC documents"
      className={className ?? ""}
      action={docs.length > 0 ? <span className="text-xs font-semibold text-warning-foreground">{docs.length} waiting</span> : undefined}
    >
      {loading ? (
        <LoadingRows count={3} />
      ) : docs.length === 0 ? (
        <EmptyRow icon={FileCheck2} title="Queue is clear" body="Identity documents customers submit for verification will wait here for review." />
      ) : (
        <ul className="divide-y">
          {docs.map((d) => (
            <li key={d.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                <FileText className="size-[18px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">
                  {DOCUMENT_TYPE_LABELS[d.documentType] ?? d.documentType} · {d.userName}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  <span className="font-mono">{d.fileName}</span> · {d.email ?? "No email"} · submitted {dateTimeFmt(d.submittedAt)}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button size="sm" variant="outline" onClick={() => setReviewing({ doc: d, decision: "rejected" })}>
                  <X className="size-3.5" />
                  Reject
                </Button>
                <Button size="sm" onClick={() => setReviewing({ doc: d, decision: "approved" })}>
                  <Check className="size-3.5" />
                  Approve
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ReviewDialog review={reviewing} onClose={() => setReviewing(null)} />
    </SectionCard>
  );
}

function ReviewDialog({
  review,
  onClose,
}: {
  review: { doc: PendingKycDocument; decision: "approved" | "rejected" } | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const submit = useServerFn(reviewKycDocument);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const approving = review?.decision === "approved";

  async function confirm() {
    if (!review) return;
    setBusy(true);
    try {
      const result = await submit({ data: { documentId: review.doc.id, decision: review.decision, note: note || undefined } });
      if (result.ok) {
        toast.success(approving ? "Document approved — customer marked Verified" : "Document rejected — customer asked to resubmit");
      } else if (result.reason === "already_reviewed") {
        toast.info("Another staff member already reviewed this document");
      } else {
        toast.error("Couldn't save the decision. Please try again.");
        return;
      }
      setNote("");
      onClose();
    } catch {
      toast.error("Couldn't save the decision. Please try again.");
    } finally {
      setBusy(false);
      void queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    }
  }

  return (
    <Dialog open={review !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>{approving ? "Approve this document?" : "Reject this document?"}</DialogTitle>
          <DialogDescription>
            {review &&
              `${DOCUMENT_TYPE_LABELS[review.doc.documentType] ?? review.doc.documentType} from ${review.doc.userName}. ${
                approving ? "Their verification status will change to Verified." : "Their verification status will change to Action needed."
              }`}
          </DialogDescription>
        </DialogHeader>
        <label className="space-y-1.5">
          <span className="text-sm font-medium text-foreground">{approving ? "Internal note (optional)" : "Reason (shared with the customer)"}</span>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} />
        </label>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant={approving ? "default" : "destructive"} onClick={confirm} disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" />}
            {approving ? "Approve" : "Reject"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RecentActivity({ data, loading, className }: SectionProps) {
  const events = data?.recentEvents ?? [];
  return (
    <SectionCard title="Recent audit activity" className={className ?? ""}>
      {loading ? (
        <LoadingRows count={4} />
      ) : events.length === 0 ? (
        <EmptyRow icon={Activity} title="No activity yet" body="Sign-ups, transactions and reviews are logged here automatically." />
      ) : (
        <ol className="space-y-3">
          {events.map((e) => (
            <li key={e.id} className="flex gap-3">
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-success" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{auditLabel(e.action).replace(/s$/, "")}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {e.actor} · {dateTimeFmt(e.createdAt)}
                  {e.environment ? ` · ${e.environment === "live" ? "Live" : "Test"}` : ""}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </SectionCard>
  );
}

function AuditMetrics({ data, loading }: SectionProps) {
  const rows = data?.auditMetrics ?? [];
  return (
    <SectionCard
      title="Audit logging metrics"
      action={<span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">All environments</span>}
    >
      {loading ? (
        <div aria-busy="true" className="space-y-3 py-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Placeholder key={i} className="h-5 w-full" />
          ))}
        </div>
      ) : (
        <div className="-mx-5 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                <th className="px-5 py-2 font-medium">Event</th>
                <th className="px-3 py-2 text-right font-medium">24 hours</th>
                <th className="px-3 py-2 text-right font-medium">7 days</th>
                <th className="px-3 py-2 text-right font-medium">All time</th>
                <th className="px-5 py-2 text-right font-medium">Last recorded</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.action} className={cn(r.allTime === 0 && "text-muted-foreground")}>
                  <td className="px-5 py-2.5">
                    <p className={cn("font-medium", r.allTime > 0 && "text-foreground")}>{r.label}</p>
                    <p className="font-mono text-[10px] text-muted-foreground">{r.action}</p>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular">{r.last24h}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular">{r.last7d}</td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold tabular">{r.allTime}</td>
                  <td className="px-5 py-2.5 text-right text-xs">{r.lastAt ? dateTimeFmt(r.lastAt) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.some((r) => r.action.startsWith("kyc") && r.allTime === 0) && (
            <p className="flex items-center gap-1.5 px-5 pt-3 text-[11px] text-muted-foreground">
              <AlertTriangle className="size-3" />
              Rows at zero simply haven't happened yet.
            </p>
          )}
        </div>
      )}
    </SectionCard>
  );
}
