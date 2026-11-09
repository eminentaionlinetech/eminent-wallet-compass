import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { Loader2, Mail, Smartphone } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { AuthErrorAlert, Field, PasswordInput, TextInput } from "@/components/auth/fields";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { safeRedirect, useAuth } from "@/lib/auth";
import { mapAuthError, type FriendlyAuthError } from "@/lib/auth-errors";
import { cn } from "@/lib/utils";
import { emailSchema, phoneSchema } from "@/lib/validation";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string | undefined } => ({
    redirect: safeRedirect(search["redirect"]),
  }),
  head: () => ({
    meta: [
      { title: "Sign in · Eminent Wallet" },
      { name: "description", content: "Sign in securely to your Eminent Wallet account." },
      { property: "og:title", content: "Sign in · Eminent Wallet" },
      { property: "og:description", content: "Sign in securely to your Eminent Wallet account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});

type Method = "email" | "phone";

function LoginPage() {
  const { redirect } = Route.useSearch();
  const router = useRouter();
  const { user, ready } = useAuth();
  const [method, setMethod] = useState<Method>("email");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [fieldError, setFieldError] = useState<{ identifier?: string; password?: string }>({});
  const [authError, setAuthError] = useState<FriendlyAuthError | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ready && user) router.history.replace(redirect ?? "/");
  }, [ready, user, redirect, router]);

  function switchMethod(m: Method) {
    setMethod(m);
    setIdentifier("");
    setFieldError({});
    setAuthError(null);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const idResult = (method === "email" ? emailSchema : phoneSchema).safeParse(identifier);
    const errs: typeof fieldError = {};
    if (!idResult.success) errs.identifier = (idResult.error.issues[0]?.message ?? "Check this field");
    if (!password) errs.password = "Enter your password";
    setFieldError(errs);
    if (!idResult.success || !password) return;

    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword(
      method === "email" ? { email: idResult.data, password } : { phone: idResult.data, password },
    );
    setBusy(false);
    if (error) {
      setAuthError(mapAuthError(error));
      return;
    }
    router.history.replace(redirect ?? "/");
  }

  return (
    <AuthLayout>
      <h1 className="text-3xl font-semibold text-foreground">Welcome back</h1>
      <p className="mt-2 text-sm text-muted-foreground">Sign in to manage your wallet.</p>

      <div role="tablist" aria-label="Sign in with" className="mt-8 grid grid-cols-2 rounded-xl bg-muted p-1">
        {(
          [
            { id: "email", label: "Email", icon: Mail },
            { id: "phone", label: "Phone", icon: Smartphone },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={method === t.id}
            onClick={() => switchMethod(t.id)}
            className={cn(
              "flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-all duration-200",
              method === t.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <t.icon className="size-4" />
            {t.label}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} noValidate className="mt-6 space-y-5">
        <AuthErrorAlert error={authError} />

        <div key={method} className="animate-page-in">
          {method === "email" ? (
            <Field label="Email address" error={fieldError.identifier}>
              {(a) => (
                <TextInput
                  {...a}
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
              )}
            </Field>
          ) : (
            <Field
              label="Phone number"
              error={fieldError.identifier}
              hint="Include your country code, e.g. +234 801 234 5678"
            >
              {(a) => (
                <TextInput
                  {...a}
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="+234 801 234 5678"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
              )}
            </Field>
          )}
        </div>

        <Field label="Password" error={fieldError.password}>
          {(a) => (
            <PasswordInput
              {...a}
              autoComplete="current-password"
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>

        <Button type="submit" disabled={busy} className="h-11 w-full rounded-lg text-[15px] font-semibold">
          {busy && <Loader2 className="size-4 animate-spin" />}
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        New to Eminent Wallet?{" "}
        <Link to="/register" className="font-semibold text-foreground underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
