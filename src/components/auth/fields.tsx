import { AlertCircle, Eye, EyeOff, Lock, MailWarning, WifiOff } from "lucide-react";
import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";

import { Input } from "@/components/ui/input";
import type { FriendlyAuthError } from "@/lib/auth-errors";
import { cn } from "@/lib/utils";

type FieldProps = {
  label: string;
  error?: string | undefined;
  hint?: ReactNode | undefined;
  optional?: boolean | undefined;
  children: (props: { id: string; "aria-invalid": boolean; "aria-describedby"?: string | undefined }) => ReactNode;
};

export function Field({ label, error, hint, optional, children }: FieldProps) {
  const id = useId();
  const msgId = `${id}-msg`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="flex items-baseline justify-between text-sm font-medium text-foreground">
        {label}
        {optional && <span className="text-xs font-normal text-muted-foreground">Optional</span>}
      </label>
      {children({ id, "aria-invalid": !!error, "aria-describedby": error || hint ? msgId : undefined })}
      {error ? (
        <p id={msgId} className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={msgId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const inputClass =
  "h-11 rounded-lg bg-card text-[15px] shadow-none focus-visible:ring-2 focus-visible:ring-ring/40 aria-[invalid=true]:border-destructive";

export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <Input {...props} className={cn(inputClass, className)} />;
}

export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className={cn(inputClass, "pr-11")} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

const ICONS = {
  locked: Lock,
  unconfirmed: MailWarning,
  network: WifiOff,
} as const;

export function AuthErrorAlert({ error }: { error: FriendlyAuthError | null }) {
  if (!error) return null;
  const Icon = ICONS[error.kind as keyof typeof ICONS] ?? AlertCircle;
  const tone =
    error.kind === "unconfirmed"
      ? "border-warning/60 bg-warning/15 text-warning-foreground"
      : "border-destructive/30 bg-destructive/5 text-destructive";
  return (
    <div role="alert" className={cn("animate-page-in flex gap-3 rounded-xl border p-3.5", tone)}>
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div>
        <p className="text-sm font-semibold">{error.title}</p>
        <p className="mt-0.5 text-[13px] leading-relaxed text-foreground/75">{error.message}</p>
      </div>
    </div>
  );
}
