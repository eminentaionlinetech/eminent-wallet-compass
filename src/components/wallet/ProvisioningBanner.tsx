import { BadgeCheck, Loader2, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatCountdown, provisioningHeadline, provisioningProgress } from "@/lib/provisioning";
import { useAccountProvisioning } from "@/lib/provisioning-queries";

/** "Identity Verified! …" status while the account number is being created. Renders nothing otherwise. */
export function ProvisioningBanner({ className }: { className?: string }) {
  const { job, running, secondsLeft, now, isFetching, refresh } = useAccountProvisioning();
  if (!job || !running) return null;
  const progress = provisioningProgress(job, now);
  const finishing = secondsLeft === 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className={["animate-page-in rounded-2xl border border-success/30 bg-success-soft p-4", className].filter(Boolean).join(" ")}
    >
      <div className="flex gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-success text-success-foreground">
          <BadgeCheck className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[10px] font-semibold tracking-wider text-success uppercase">Provisioning account</p>
          <p className="mt-0.5 text-sm font-semibold text-foreground">{provisioningHeadline(job.email, job.emailStatus)}</p>
          {job.emailStatus === "not_configured" && (
            <p className="mt-1 text-xs text-muted-foreground">
              Email delivery isn't set up yet, so we can't send it to {job.email}.
            </p>
          )}
        </div>
      </div>

      <div className="mt-4">
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-success/15"
          role="progressbar"
          aria-label="Account number progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <div className="h-full rounded-full bg-success transition-[width] duration-1000 ease-linear" style={{ width: `${progress * 100}%` }} />
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-xs font-medium text-foreground/80">
            <Loader2 className="size-3.5 animate-spin text-success" />
            {finishing ? (
              "Finishing up…"
            ) : (
              <>
                Creating your account · <span className="font-mono tabular">{formatCountdown(secondsLeft)}</span> left
              </>
            )}
          </p>
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => void refresh()} disabled={isFetching}>
            <RefreshCw className={isFetching ? "size-3.5 animate-spin" : "size-3.5"} />
            Refresh
          </Button>
        </div>
      </div>
    </div>
  );
}
