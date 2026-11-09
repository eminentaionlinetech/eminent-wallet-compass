import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Briefcase,
  Building2,
  Check,
  GraduationCap,
  Loader2,
  MailCheck,
  Store,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useState, type FormEvent } from "react";

import { AuthErrorAlert, Field, PasswordInput, TextInput } from "@/components/auth/fields";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { mapAuthError, type FriendlyAuthError } from "@/lib/auth-errors";
import { cn } from "@/lib/utils";
import { ACCOUNT_TYPE_LABELS, fieldErrors, registerSchema, type AccountType } from "@/lib/validation";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Create account · Eminent Wallet" },
      { name: "description", content: "Open a Personal, Student, Salary Earner, Business or Company wallet." },
      { property: "og:title", content: "Create account · Eminent Wallet" },
      { property: "og:description", content: "Open a Personal, Student, Salary Earner, Business or Company wallet." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RegisterPage,
});

const TYPES: { id: AccountType; icon: LucideIcon; blurb: string }[] = [
  { id: "personal", icon: UserRound, blurb: "Everyday spending and saving" },
  { id: "student", icon: GraduationCap, blurb: "Allowances, fees and budgeting" },
  { id: "salary_earner", icon: Briefcase, blurb: "Receive and plan your pay" },
  { id: "business", icon: Store, blurb: "Sole traders and small shops" },
  { id: "company", icon: Building2, blurb: "Registered companies and teams" },
];

function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    accountType: "" as AccountType | "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    acceptTerms: false,
  });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const [authError, setAuthError] = useState<FriendlyAuthError | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const parsed = registerSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrors<keyof typeof form>(parsed.error));
      return;
    }
    setErrors({});
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { account_type: parsed.data.accountType, phone: parsed.data.phone || null },
      },
    });
    setBusy(false);
    if (error) {
      setAuthError(mapAuthError(error));
      return;
    }
    if (data.user && data.user.identities?.length === 0) {
      setAuthError(mapAuthError({ code: "user_already_exists" }));
      return;
    }
    if (data.session) {
      navigate({ to: "/setup" });
      return;
    }
    setSentTo(parsed.data.email);
  }

  if (sentTo) {
    return (
      <AuthLayout>
        <div className="animate-page-in">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-success-soft text-success">
            <MailCheck className="size-6" />
          </span>
          <h1 className="mt-6 text-3xl font-semibold text-foreground">Check your email</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            We sent a confirmation link to <span className="font-semibold text-foreground">{sentTo}</span>.
            Open it to activate your account — you'll then set up your details.
          </p>
          <Button asChild variant="outline" className="mt-8 h-11 w-full rounded-lg">
            <Link to="/auth">Back to sign in</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h1 className="text-3xl font-semibold text-foreground">Create your account</h1>
      <p className="mt-2 text-sm text-muted-foreground">It takes about two minutes.</p>

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
        <AuthErrorAlert error={authError} />

        <fieldset>
          <legend className="text-sm font-medium text-foreground">Account type</legend>
          <div role="radiogroup" aria-label="Account type" className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {TYPES.map((t) => {
              const selected = form.accountType === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => set("accountType", t.id)}
                  className={cn(
                    "relative flex flex-col items-start gap-2 rounded-xl border bg-card p-3 text-left transition-all duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    selected ? "border-success ring-1 ring-success" : "hover:border-foreground/25",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-8 items-center justify-center rounded-lg transition-colors",
                      selected ? "bg-success text-success-foreground" : "bg-muted text-foreground",
                    )}
                  >
                    <t.icon className="size-4" />
                  </span>
                  <span className="text-sm font-semibold text-foreground">{ACCOUNT_TYPE_LABELS[t.id]}</span>
                  <span className="text-[11.5px] leading-snug text-muted-foreground">{t.blurb}</span>
                  {selected && <Check className="absolute top-3 right-3 size-4 text-success" />}
                </button>
              );
            })}
          </div>
          {errors.accountType && (
            <p className="mt-1.5 text-xs font-medium text-destructive">{errors.accountType}</p>
          )}
        </fieldset>

        <Field label="Email address" error={errors.email}>
          {(a) => (
            <TextInput
              {...a}
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
            />
          )}
        </Field>

        <Field label="Phone number" optional error={errors.phone} hint="Include your country code">
          {(a) => (
            <TextInput
              {...a}
              type="tel"
              autoComplete="tel"
              placeholder="+234 801 234 5678"
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
            />
          )}
        </Field>

        <Field label="Password" error={errors.password} hint="At least 8 characters, with letters and numbers">
          {(a) => (
            <PasswordInput
              {...a}
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => set("password", e.target.value)}
            />
          )}
        </Field>

        <Field label="Confirm password" error={errors.confirmPassword}>
          {(a) => (
            <PasswordInput
              {...a}
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={(e) => set("confirmPassword", e.target.value)}
            />
          )}
        </Field>

        <div>
          <label className="flex items-start gap-3 text-sm text-muted-foreground">
            <Checkbox
              checked={form.acceptTerms}
              onCheckedChange={(v) => set("acceptTerms", v === true)}
              aria-invalid={!!errors.acceptTerms}
              className="mt-0.5 data-[state=checked]:border-success data-[state=checked]:bg-success"
            />
            I agree to the Terms of Service and Privacy Policy.
          </label>
          {errors.acceptTerms && (
            <p className="mt-1.5 text-xs font-medium text-destructive">{errors.acceptTerms}</p>
          )}
        </div>

        <Button type="submit" disabled={busy} className="h-11 w-full rounded-lg text-[15px] font-semibold">
          {busy && <Loader2 className="size-4 animate-spin" />}
          {busy ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link to="/auth" className="font-semibold text-foreground underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
