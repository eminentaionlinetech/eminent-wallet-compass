import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8", className)}>
      <rect width="32" height="32" rx="9" className="fill-success" />
      <path
        d="M10 9h12v3.2h-8.6v2.2h7.2v3.2h-7.2v2.2H22V23H10z"
        className="fill-success-foreground"
      />
    </svg>
  );
}

export function Logo({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="leading-none">
        <span
          className={cn(
            "block font-display text-[15px] font-semibold tracking-[0.08em]",
            inverse ? "text-sidebar-accent-foreground" : "text-foreground",
          )}
        >
          EMINENT
        </span>
        <span
          className={cn(
            "mt-0.5 block font-mono text-[10px] uppercase tracking-[0.32em]",
            inverse ? "text-sidebar-foreground/60" : "text-muted-foreground",
          )}
        >
          Wallet
        </span>
      </span>
    </span>
  );
}
