import { OTPInput, OTPInputContext, REGEXP_ONLY_DIGITS } from "input-otp";
import { useContext } from "react";

import { PIN_LENGTH } from "@/lib/security";
import { cn } from "@/lib/utils";

/** Four masked digit boxes. Digits are shown as dots, never as numbers. */
export function PinInput({
  value,
  onChange,
  onComplete,
  autoFocus,
  disabled,
  invalid,
  id,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  onComplete?: ((v: string) => void) | undefined;
  autoFocus?: boolean | undefined;
  disabled?: boolean | undefined;
  invalid?: boolean | undefined;
  id?: string | undefined;
  label: string;
}) {
  return (
    <OTPInput
      id={id}
      aria-label={label}
      aria-invalid={invalid || undefined}
      maxLength={PIN_LENGTH}
      value={value}
      onChange={onChange}
      {...(onComplete ? { onComplete } : {})}
      pattern={REGEXP_ONLY_DIGITS}
      inputMode="numeric"
      autoComplete="off"
      autoFocus={autoFocus}
      disabled={disabled}
      containerClassName="flex items-center justify-center gap-2.5 has-[:disabled]:opacity-50"
    >
      <PinSlots invalid={invalid} />
    </OTPInput>
  );
}

function PinSlots({ invalid }: { invalid?: boolean | undefined }) {
  const ctx = useContext(OTPInputContext);
  return (
    <>
      {ctx.slots.map((slot, i) => (
        <div
          key={i}
          className={cn(
            "relative flex size-12 items-center justify-center rounded-xl border bg-card transition-all duration-150",
            slot.isActive && "border-primary ring-2 ring-ring/30",
            invalid && "border-destructive",
          )}
        >
          {slot.char ? (
            <span className="size-3 rounded-full bg-foreground" />
          ) : slot.hasFakeCaret ? (
            <span className="h-5 w-px animate-pulse bg-foreground" />
          ) : null}
        </div>
      ))}
    </>
  );
}
