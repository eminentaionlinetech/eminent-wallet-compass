import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Glasses, Loader2, PlugZap, ScanFace, Sun, UserRound, Timer } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { ChoiceGroup, Notice } from "@/components/wallet/flows/parts";
import { Button } from "@/components/ui/button";
import type { LivenessStatus } from "@/lib/kyc";
import { submitLiveness } from "@/lib/kyc.functions";
import { getLivenessSdk } from "@/lib/liveness";
import type { AppMode } from "@/lib/nav";
import { cn } from "@/lib/utils";

const INSTRUCTIONS = [
  { icon: UserRound, text: "Center your face in the frame" },
  { icon: Sun, text: "Ensure good lighting" },
  { icon: Glasses, text: "Remove sunglasses, hats or masks" },
  { icon: Timer, text: "Hold still until the check finishes" },
];

const PROMPTS = ["Center your face…", "Hold still…", "Blink slowly…", "Checking liveness…"];
const CAPTURE_MS = 3200;

export function LivenessStep({
  mode,
  status,
  disabled,
}: {
  mode: AppMode;
  status: LivenessStatus;
  disabled: boolean;
}) {
  const queryClient = useQueryClient();
  const submit = useServerFn(submitLiveness);
  const sdkContainer = useRef<HTMLDivElement>(null);
  const [capturing, setCapturing] = useState(false);
  const [prompt, setPrompt] = useState(0);
  const [outcome, setOutcome] = useState<"passed" | "failed">("passed");
  const [error, setError] = useState<string | null>(null);
  const live = mode === "live";

  useEffect(() => {
    if (!capturing) return;
    setPrompt(0);
    const id = setInterval(() => setPrompt((p) => Math.min(p + 1, PROMPTS.length - 1)), CAPTURE_MS / PROMPTS.length);
    return () => clearInterval(id);
  }, [capturing]);

  async function record(environment: AppMode) {
    const res = await submit({ data: { environment, testOutcome: outcome } });
    if (!res.ok) {
      setError(res.reason === "identity_required" ? "Submit your ID number first." : "We couldn't save the result. Please try again.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["kyc"] });
    if (res.status === "passed") toast.success("Face Liveness Check passed");
    else if (res.status === "failed") toast.error("Face Liveness Check failed");
  }

  async function start() {
    setError(null);
    if (live) {
      const sdk = getLivenessSdk();
      if (!sdk) {
        // No licensed SDK connected: record the attempt so the status reads "provider required".
        setCapturing(true);
        try {
          await record("live");
        } finally {
          setCapturing(false);
        }
        return;
      }
      if (sdkContainer.current) await sdk.start(sdkContainer.current);
      return;
    }
    setCapturing(true);
    try {
      await new Promise((r) => setTimeout(r, CAPTURE_MS));
      await record("test");
    } catch {
      setError("We couldn't reach Eminent Wallet. Check your connection and try again.");
    } finally {
      setCapturing(false);
    }
  }

  const done = status === "passed";
  const ringTone = capturing ? "border-success" : done ? "border-success" : status === "failed" ? "border-destructive" : "border-inverse-foreground/40";

  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,15rem)_1fr] md:items-start">
      <div
        ref={sdkContainer}
        role="img"
        aria-label={capturing ? PROMPTS[prompt] : "Camera frame"}
        className="surface-inverse relative mx-auto aspect-[4/5] w-full max-w-60 overflow-hidden rounded-3xl bg-balance text-inverse-foreground shadow-elevated"
      >
        {/* Corner brackets */}
        {["top-3 left-3 border-t-2 border-l-2 rounded-tl-xl", "top-3 right-3 border-t-2 border-r-2 rounded-tr-xl", "bottom-3 left-3 border-b-2 border-l-2 rounded-bl-xl", "bottom-3 right-3 border-b-2 border-r-2 rounded-br-xl"].map(
          (c) => (
            <span key={c} aria-hidden className={cn("absolute size-6 border-inverse-foreground/50", c)} />
          ),
        )}
        {/* Face guide */}
        <div
          aria-hidden
          className={cn(
            "absolute inset-x-[18%] top-[12%] bottom-[22%] rounded-[50%] border-2 transition-colors duration-300",
            capturing || done ? "border-solid" : "border-dashed",
            ringTone,
          )}
        />
        <ScanFace
          aria-hidden
          className={cn(
            "absolute top-[30%] left-1/2 size-16 -translate-x-1/2 transition-opacity duration-300",
            capturing ? "opacity-20" : "opacity-40",
          )}
          strokeWidth={1.2}
        />
        {capturing && !live && (
          <span aria-hidden className="animate-scan absolute inset-x-[18%] h-0.5 rounded-full bg-success shadow-[0_0_12px_2px_var(--success)]" />
        )}
        <div className="absolute inset-x-0 bottom-0 p-3 text-center">
          <p aria-live="polite" className="rounded-full bg-inverse-foreground/10 px-3 py-1.5 text-[11px] font-semibold backdrop-blur-sm">
            {capturing
              ? live
                ? "Contacting provider…"
                : PROMPTS[prompt]
              : done
                ? "Liveness confirmed"
                : status === "failed"
                  ? "Try again"
                  : status === "provider_required"
                    ? "Provider connection required"
                    : "Camera ready"}
          </p>
        </div>
        <span className="absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-inverse-foreground/10 px-2 py-0.5 font-mono text-[9px] tracking-wider uppercase">
          {live ? "Live · SDK" : "Test · simulated"}
        </span>
      </div>

      <div className="space-y-4">
        <ul className="grid gap-2 sm:grid-cols-2">
          {INSTRUCTIONS.map((i) => (
            <li key={i.text} className="flex items-center gap-2.5 rounded-xl border bg-card px-3 py-2.5 text-[13px] font-medium text-foreground">
              <i.icon className="size-4 shrink-0 text-success" />
              {i.text}
            </li>
          ))}
        </ul>

        {live ? (
          <Notice tone="warning" title="Provider connection required">
            Live face checks use a licensed biometric KYC provider, which isn't connected yet. No photo or video is
            captured or stored.
          </Notice>
        ) : (
          <>
            <ChoiceGroup
              label="Test result to simulate"
              value={outcome}
              onChange={setOutcome}
              options={[
                { value: "passed", label: "Pass", hint: "Unlocks Tier 2" },
                { value: "failed", label: "Fail", hint: "See the retry state" },
              ]}
            />
            <p className="text-xs text-muted-foreground">Test mode doesn't turn on your camera. Nothing is captured or uploaded.</p>
          </>
        )}

        {error && <Notice tone="danger" title="Not completed">{error}</Notice>}

        <Button onClick={start} disabled={disabled || capturing} className="w-full sm:w-auto">
          {capturing ? <Loader2 className="size-4 animate-spin" /> : live ? <PlugZap className="size-4" /> : <Camera className="size-4" />}
          {live ? "Start Face Liveness Check" : capturing ? "Capturing…" : done ? "Run again" : "Simulate capture"}
        </Button>
      </div>
    </div>
  );
}
