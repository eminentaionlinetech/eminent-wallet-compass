import { useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useApp } from "@/lib/app-context";
import { cn } from "@/lib/utils";

export function ModeBanner() {
  const { mode, setMode } = useApp();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const isLive = mode === "live";

  return (
    <div
      role="region"
      aria-label="Environment mode"
      className={cn(
        "sticky top-0 z-50 h-11 border-b transition-colors duration-300",
        isLive
          ? "border-inverse bg-inverse text-inverse-foreground"
          : "stripes-warning border-warning bg-warning text-warning-foreground",
      )}
    >
      <div className="flex h-full items-center justify-between gap-3 px-3 md:px-6">
        <div className="flex min-w-0 items-center gap-2.5 text-xs font-semibold">
          <span className="relative flex size-2 shrink-0">
            {isLive && (
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-75" />
            )}
            <span
              className={cn(
                "relative inline-flex size-2 rounded-full",
                isLive ? "bg-success" : "bg-warning-foreground",
              )}
            />
          </span>
          <span className="hidden truncate sm:inline">
            {isLive
              ? "Live mode — real funds and production data"
              : "Test / demo mode — simulated funds, no real money moves"}
          </span>
          <span className="truncate sm:hidden">{isLive ? "Real funds" : "Simulated"}</span>
        </div>

        <div
          role="group"
          aria-label="Switch environment mode"
          className={cn(
            "flex shrink-0 rounded-lg p-0.5 font-mono text-[10.5px] font-semibold tracking-wide sm:text-[11px]",
            isLive ? "bg-inverse-foreground/10" : "bg-warning-foreground/10",
          )}
        >
          <button
            type="button"
            aria-pressed={!isLive}
            onClick={() => setMode("test")}
            className={cn(
              "rounded-md px-2.5 py-1 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              !isLive
                ? "bg-warning-foreground text-warning shadow-sm"
                : "text-inverse-muted hover:text-inverse-foreground",
            )}
          >
            TEST / DEMO MODE
          </button>
          <button
            type="button"
            aria-pressed={isLive}
            onClick={() => !isLive && setConfirmOpen(true)}
            className={cn(
              "rounded-md px-2.5 py-1 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isLive
                ? "bg-success text-success-foreground shadow-sm"
                : "text-warning-foreground/70 hover:text-warning-foreground",
            )}
          >
            LIVE MODE
          </button>
        </div>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Switch to Live mode?</AlertDialogTitle>
            <AlertDialogDescription>
              In Live mode, actions use real funds and production data. Transfers cannot be
              undone. Only continue if you intend to work with real money.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay in Test mode</AlertDialogCancel>
            <AlertDialogAction
              className="bg-success text-success-foreground hover:bg-success/90"
              onClick={() => setMode("live")}
            >
              Go live
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
