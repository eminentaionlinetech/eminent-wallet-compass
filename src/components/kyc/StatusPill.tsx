import { cn } from "@/lib/utils";

const TONES = {
  neutral: "bg-muted text-muted-foreground",
  pending: "bg-warning/25 text-warning-foreground",
  success: "bg-success-soft text-success",
  danger: "bg-destructive/10 text-destructive",
};

export function StatusPill({ status, label }: { status: string; label: string }) {
  const tone =
    status === "verified" || status === "passed"
      ? "success"
      : status === "failed"
        ? "danger"
        : status === "pending" || status === "captured" || status === "provider_required"
          ? "pending"
          : "neutral";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider whitespace-nowrap uppercase",
        TONES[tone],
      )}
    >
      <span className={cn("size-1.5 rounded-full bg-current", tone === "pending" && "animate-pulse")} />
      {label}
    </span>
  );
}
