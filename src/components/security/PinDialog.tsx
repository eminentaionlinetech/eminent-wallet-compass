import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { StepIndicator } from "@/components/wallet/flows/parts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { pinFormatError, PIN_LOCK_MINUTES } from "@/lib/security";
import { setTransactionPin } from "@/lib/security.functions";

import { PinInput } from "./PinInput";

type Step = "current" | "new" | "confirm";

/** Set up a 4-digit transaction PIN, or change it (which needs the current PIN first). */
export function PinDialog({
  open,
  onOpenChange,
  hasPin,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasPin: boolean;
}) {
  const queryClient = useQueryClient();
  const save = useServerFn(setTransactionPin);
  const [step, setStep] = useState<Step>(hasPin ? "current" : "new");
  const [current, setCurrent] = useState("");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep(hasPin ? "current" : "new");
    setCurrent("");
    setPin("");
    setConfirm("");
    setError(null);
  }, [open, hasPin]);

  const steps = hasPin ? ["Current PIN", "New PIN", "Confirm"] : ["Choose PIN", "Confirm"];
  const stepIndex = hasPin ? ["current", "new", "confirm"].indexOf(step) : step === "new" ? 0 : 1;

  function next() {
    setError(null);
    if (step === "current") {
      if (current.length !== 4) return setError("Enter your current 4-digit PIN");
      setStep("new");
      return;
    }
    if (step === "new") {
      const err = pinFormatError(pin);
      if (err) return setError(err);
      if (hasPin && pin === current) return setError("Choose a PIN that's different from your current one");
      setStep("confirm");
      return;
    }
    void submit();
  }

  async function submit() {
    if (confirm !== pin) {
      setError("The PINs don't match. Enter your new PIN again.");
      setConfirm("");
      return;
    }
    setSaving(true);
    try {
      const res = await save({ data: { pin, confirmPin: confirm, currentPin: hasPin ? current : undefined } });
      if (res.result === "set" || res.result === "changed") {
        toast.success(res.result === "set" ? "Transaction PIN set" : "Transaction PIN changed");
        onOpenChange(false);
      } else if (res.result === "invalid_current") {
        setStep("current");
        setCurrent("");
        setError(`Your current PIN is incorrect. ${res.attemptsLeft} ${res.attemptsLeft === 1 ? "try" : "tries"} left before it locks for ${PIN_LOCK_MINUTES} minutes.`);
      } else if (res.result === "locked") {
        setError(
          `Too many wrong PINs. Try again after ${new Date(res.lockedUntil).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`,
        );
      } else {
        setError("We couldn't save your PIN. Please try again.");
      }
    } catch {
      setError("We couldn't reach Eminent Wallet. Check your connection and try again.");
    } finally {
      setSaving(false);
      void queryClient.invalidateQueries({ queryKey: ["pin-status"] });
    }
  }

  const value = step === "current" ? current : step === "new" ? pin : confirm;
  const setValue = step === "current" ? setCurrent : step === "new" ? setPin : setConfirm;
  const copy = {
    current: { title: "Enter your current PIN", body: "We need it before you can choose a new one." },
    new: { title: hasPin ? "Choose a new PIN" : "Choose a 4-digit PIN", body: "Avoid birthdays, repeated digits and runs like 1234." },
    confirm: { title: "Confirm your PIN", body: "Enter the same 4 digits again." },
  }[step];

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-w-sm rounded-2xl p-6">
        <DialogHeader className="items-center text-center sm:text-center">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <KeyRound className="size-5" />
          </span>
          <DialogTitle className="pt-2 font-display text-lg">{hasPin ? "Change transaction PIN" : "Set up transaction PIN"}</DialogTitle>
          <DialogDescription>You'll enter this PIN to authorise every transfer and withdrawal.</DialogDescription>
        </DialogHeader>

        <div className="mt-2 space-y-5">
          <StepIndicator labels={steps} current={stepIndex} />
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              next();
            }}
          >
            <div className="text-center">
              <p className="text-sm font-semibold text-foreground">{copy.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{copy.body}</p>
            </div>
            <PinInput
              key={step}
              label={copy.title}
              value={value}
              onChange={(v) => {
                setValue(v);
                if (error) setError(null);
              }}
              autoFocus
              disabled={saving}
              invalid={!!error}
            />
            <p role="alert" className="min-h-4 text-center text-xs font-medium text-destructive">
              {error}
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1" disabled={value.length !== 4 || saving}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                {step === "confirm" ? (hasPin ? "Save new PIN" : "Set PIN") : "Continue"}
              </Button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
