import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Field, TextInput } from "@/components/auth/fields";
import { Logo } from "@/components/shell/Logo";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { COUNTRIES, getCountry } from "@/lib/countries";
import { profileQueryOptions } from "@/lib/profile";
import { cn } from "@/lib/utils";
import {
  ACCOUNT_TYPE_LABELS,
  addressSchema,
  fieldErrors,
  identitySchema,
  legalNameSchema,
} from "@/lib/validation";

export const Route = createFileRoute("/_authenticated/setup")({
  head: () => ({
    meta: [
      { title: "Account setup · Eminent Wallet" },
      { name: "description", content: "Add your legal name, date of birth, country and address." },
      { property: "og:title", content: "Account setup · Eminent Wallet" },
      { property: "og:description", content: "Add your legal name, date of birth, country and address." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQueryOptions(context.user.id)),
  component: SetupPage,
});

const STEPS = ["Legal name", "Identity", "Address", "Review"];

function SetupPage() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(profileQueryOptions(user.id));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const editing = !!profile?.setup_completed_at;

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    legal_first_name: profile?.legal_first_name ?? "",
    legal_middle_name: profile?.legal_middle_name ?? "",
    legal_last_name: profile?.legal_last_name ?? "",
    date_of_birth: profile?.date_of_birth ?? "",
    country: profile?.country ?? "",
    address_line1: profile?.address_line1 ?? "",
    address_line2: profile?.address_line2 ?? "",
    city: profile?.city ?? "",
    state_region: profile?.state_region ?? "",
    postal_code: profile?.postal_code ?? "",
  });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const country = getCountry(form.country);
  const today = new Date().toISOString().slice(0, 10);

  function validate(i: number) {
    const schema =
      i === 0 ? legalNameSchema : i === 1 ? identitySchema : i === 2 ? addressSchema(!!country?.postalRequired) : null;
    if (!schema) return true;
    const r = schema.safeParse(form);
    setErrors(r.success ? {} : fieldErrors<keyof typeof form>(r.error));
    return r.success;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (step < 3) {
      if (validate(step)) setStep(step + 1);
      return;
    }
    // Re-check every step before saving.
    for (let i = 0; i < 3; i++) {
      if (!validate(i)) {
        setStep(i);
        return;
      }
    }
    const name = legalNameSchema.parse(form);
    const identity = identitySchema.parse(form);
    const address = addressSchema(!!country?.postalRequired).parse(form);
    setSaving(true);
    const { data, error } = await supabase
      .from("profiles")
      .update({
        ...name,
        legal_middle_name: name.legal_middle_name || null,
        ...identity,
        ...address,
        address_line2: address.address_line2 || null,
        postal_code: address.postal_code || null,
        setup_completed_at: profile?.setup_completed_at ?? new Date().toISOString(),
      })
      .eq("id", user.id)
      .select()
      .single();
    setSaving(false);
    if (error) {
      toast.error("We couldn't save your details. Please try again.");
      return;
    }
    queryClient.setQueryData(profileQueryOptions(user.id).queryKey, data);
    toast.success(editing ? "Your details were updated" : "Your account is set up");
    navigate({ to: editing ? "/profile" : "/" });
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-2.75rem)] w-full max-w-xl flex-col px-5 py-8 md:py-12">
      <div className="flex items-center justify-between">
        <Logo />
        {editing ? (
          <Button variant="ghost" size="sm" onClick={() => navigate({ to: "/profile" })}>
            Cancel
          </Button>
        ) : (
          <Button variant="ghost" size="sm" onClick={signOut}>
            Sign out
          </Button>
        )}
      </div>

      <div className="mt-10">
        <p className="font-mono text-[11px] font-medium tracking-[0.18em] text-muted-foreground uppercase">
          {profile ? ACCOUNT_TYPE_LABELS[profile.account_type] : ""} account · Step {step + 1} of 4
        </p>
        <h1 className="mt-1 text-3xl font-semibold text-foreground">
          {editing ? "Update your details" : "Set up your account"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Use the details on your official ID so we can verify you later.
        </p>
      </div>

      <ol className="mt-8 grid grid-cols-4 gap-2" aria-label="Setup progress">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined}>
            <div
              className={cn(
                "h-1.5 rounded-full transition-colors duration-300",
                i < step ? "bg-success" : i === step ? "bg-foreground" : "bg-muted",
              )}
            />
            <span
              className={cn(
                "mt-2 flex items-center gap-1 text-[11px] font-semibold",
                i <= step ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {i < step && <Check className="size-3 text-success" />}
              {s}
            </span>
          </li>
        ))}
      </ol>

      <form onSubmit={onSubmit} noValidate className="mt-8 flex flex-1 flex-col">
        <div key={step} className="animate-page-in space-y-5 rounded-2xl border bg-card p-5 shadow-card md:p-6">
          {step === 0 && (
            <>
              <Field label="First name" error={errors.legal_first_name}>
                {(a) => (
                  <TextInput {...a} autoComplete="given-name" value={form.legal_first_name} onChange={(e) => set("legal_first_name", e.target.value)} />
                )}
              </Field>
              <Field label="Middle name" optional error={errors.legal_middle_name}>
                {(a) => (
                  <TextInput {...a} autoComplete="additional-name" value={form.legal_middle_name} onChange={(e) => set("legal_middle_name", e.target.value)} />
                )}
              </Field>
              <Field label="Last name" error={errors.legal_last_name}>
                {(a) => (
                  <TextInput {...a} autoComplete="family-name" value={form.legal_last_name} onChange={(e) => set("legal_last_name", e.target.value)} />
                )}
              </Field>
            </>
          )}

          {step === 1 && (
            <>
              <Field label="Date of birth" error={errors.date_of_birth}>
                {(a) => (
                  <TextInput {...a} type="date" max={today} autoComplete="bday" value={form.date_of_birth} onChange={(e) => set("date_of_birth", e.target.value)} />
                )}
              </Field>
              <Field label="Country of residence" error={errors.country}>
                {(a) => (
                  <Select value={form.country} onValueChange={(v) => set("country", v)}>
                    <SelectTrigger id={a.id} aria-invalid={a["aria-invalid"]} aria-describedby={a["aria-describedby"]} className="h-11 w-full rounded-lg bg-card text-[15px] aria-[invalid=true]:border-destructive">
                      <SelectValue placeholder="Choose a country" />
                    </SelectTrigger>
                    <SelectContent>
                      {COUNTRIES.map((c) => (
                        <SelectItem key={c.code} value={c.code}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </Field>
            </>
          )}

          {step === 2 && (
            <>
              <Field label="Street address" error={errors.address_line1}>
                {(a) => (
                  <TextInput {...a} autoComplete="address-line1" placeholder="House number and street" value={form.address_line1} onChange={(e) => set("address_line1", e.target.value)} />
                )}
              </Field>
              <Field label="Apartment, suite, etc." optional error={errors.address_line2}>
                {(a) => (
                  <TextInput {...a} autoComplete="address-line2" value={form.address_line2} onChange={(e) => set("address_line2", e.target.value)} />
                )}
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="City / town" error={errors.city}>
                  {(a) => (
                    <TextInput {...a} autoComplete="address-level2" value={form.city} onChange={(e) => set("city", e.target.value)} />
                  )}
                </Field>
                <Field label={country?.regionLabel ?? "State / region"} error={errors.state_region}>
                  {(a) => (
                    <TextInput {...a} autoComplete="address-level1" value={form.state_region} onChange={(e) => set("state_region", e.target.value)} />
                  )}
                </Field>
              </div>
              <Field label={country?.postalLabel ?? "Postal code"} optional={!country?.postalRequired} error={errors.postal_code}>
                {(a) => (
                  <TextInput {...a} autoComplete="postal-code" value={form.postal_code} onChange={(e) => set("postal_code", e.target.value)} />
                )}
              </Field>
            </>
          )}

          {step === 3 && (
            <dl className="divide-y text-sm">
              {[
                ["Legal name", [form.legal_first_name, form.legal_middle_name, form.legal_last_name].filter(Boolean).join(" "), 0],
                ["Date of birth", form.date_of_birth, 1],
                ["Country", country?.name ?? "", 1],
                [
                  "Address",
                  [form.address_line1, form.address_line2, form.city, form.state_region, form.postal_code].filter(Boolean).join(", "),
                  2,
                ],
              ].map(([label, value, target]) => (
                <div key={label as string} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-0.5 font-medium text-foreground">{value}</dd>
                  </div>
                  <button type="button" onClick={() => setStep(target as number)} className="text-xs font-semibold text-success hover:underline">
                    Edit
                  </button>
                </div>
              ))}
            </dl>
          )}
        </div>

        <div className="mt-6 flex gap-3 pb-4">
          {step > 0 && (
            <Button type="button" variant="outline" className="h-11 rounded-lg" onClick={() => { setErrors({}); setStep(step - 1); }}>
              <ArrowLeft className="size-4" />
              Back
            </Button>
          )}
          <Button type="submit" disabled={saving} className="h-11 flex-1 rounded-lg text-[15px] font-semibold">
            {saving && <Loader2 className="size-4 animate-spin" />}
            {step < 3 ? "Continue" : saving ? "Saving…" : editing ? "Save changes" : "Confirm and finish"}
          </Button>
        </div>
      </form>
    </div>
  );
}
