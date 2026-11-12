import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { EyeOff, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, TextInput, inputClass } from "@/components/auth/fields";
import { ChoiceGroup, Notice } from "@/components/wallet/flows/parts";
import { Button } from "@/components/ui/button";
import {
  DOCUMENT_CHOICES,
  ID_TYPE_LABELS,
  idFormatError,
  KYC_COUNTRIES,
  requiredIdFields,
  usesDocumentChoice,
  type IdentityTestOutcome,
  type IdType,
} from "@/lib/kyc";
import { submitIdentity } from "@/lib/kyc.functions";
import type { AppMode } from "@/lib/nav";
import { cn } from "@/lib/utils";

/**
 * Government ID number entry. Fields change with the country. Raw numbers stay in this
 * component's memory only and are cleared as soon as they're submitted.
 */
export function IdentityStep({
  mode,
  defaultCountry,
  onDone,
  onCancel,
}: {
  mode: AppMode;
  defaultCountry: string;
  onDone: () => void;
  onCancel?: (() => void) | undefined;
}) {
  const queryClient = useQueryClient();
  const submit = useServerFn(submitIdentity);
  const [country, setCountry] = useState(defaultCountry);
  const [docChoice, setDocChoice] = useState<IdType>("passport");
  const [values, setValues] = useState<Partial<Record<IdType, string>>>({});
  const [errors, setErrors] = useState<Partial<Record<IdType, string>>>({});
  const [outcome, setOutcome] = useState<IdentityTestOutcome>("verified");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const live = mode === "live";

  const fields = requiredIdFields(country, docChoice);

  async function onSubmit() {
    const errs: Partial<Record<IdType, string>> = {};
    for (const f of fields) {
      const err = idFormatError(f.type, values[f.type] ?? "");
      if (err) errs[f.type] = err;
    }
    setErrors(errs);
    setFormError(null);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const res = await submit({
        data: {
          environment: mode,
          country,
          documents: fields.map((f) => ({ type: f.type, number: (values[f.type] ?? "").trim() })),
          testOutcome: outcome,
        },
      });
      if (!res.ok) {
        setFormError("We couldn't save your details. Please try again.");
        return;
      }
      setValues({});
      await queryClient.invalidateQueries({ queryKey: ["kyc"] });
      toast.success(
        res.status === "verified"
          ? "ID verified — Tier 1 unlocked"
          : res.status === "provider_required"
            ? "Saved. Provider connection required."
            : res.status === "pending"
              ? "ID submitted — pending"
              : "ID check failed",
      );
      onDone();
    } catch {
      setFormError("We couldn't reach Eminent Wallet. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void onSubmit();
      }}
    >
      <Field label="Country of your ID">
        {(p) => (
          <select
            {...p}
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              setValues({});
              setErrors({});
            }}
            className={cn(inputClass, "w-full border px-3 text-sm")}
          >
            {KYC_COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </Field>

      {usesDocumentChoice(country) && (
        <ChoiceGroup
          label="Government ID"
          value={docChoice}
          onChange={(v) => {
            setDocChoice(v);
            setValues({});
            setErrors({});
          }}
          options={DOCUMENT_CHOICES.map((t) => ({ value: t, label: ID_TYPE_LABELS[t].replace(" number", "") }))}
        />
      )}

      <div key={`${country}-${docChoice}`} className="animate-page-in space-y-4">
        {fields.map((f) => {
          const v = values[f.type] ?? "";
          return (
            <Field
              key={f.type}
              label={f.label}
              error={errors[f.type]}
              hint={
                f.numeric && f.maxLength === 11 ? (
                  <>
                    {f.hint} <span className="font-mono tabular">{v.length}/11</span>
                  </>
                ) : (
                  f.hint
                )
              }
            >
              {(p) => (
                <TextInput
                  {...p}
                  value={v}
                  onChange={(e) => {
                    setValues((s) => ({ ...s, [f.type]: e.target.value }));
                    if (errors[f.type]) setErrors((s) => ({ ...s, [f.type]: undefined }));
                  }}
                  onBlur={() => v && setErrors((s) => ({ ...s, [f.type]: idFormatError(f.type, v) ?? undefined }))}
                  placeholder={f.placeholder}
                  inputMode={f.numeric ? "numeric" : "text"}
                  maxLength={f.maxLength + (f.numeric ? 0 : 4)}
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono tracking-wider"
                />
              )}
            </Field>
          );
        })}
      </div>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <EyeOff className="mt-0.5 size-3.5 shrink-0" />
        We never show or store your full number. After you submit, only the last 4 digits are kept, like *******4321.
      </p>

      {live ? (
        <Notice tone="warning" title="Provider connection required">
          Live checks need a licensed identity provider, which isn't connected yet. Your masked details will be saved,
          but your tier won't change until a provider confirms them.
        </Notice>
      ) : (
        <ChoiceGroup
          label="Test result to simulate"
          value={outcome}
          onChange={setOutcome}
          options={[
            { value: "verified", label: "Verified", hint: "Unlocks Tier 1" },
            { value: "pending", label: "Pending", hint: "Still checking" },
            { value: "failed", label: "Failed", hint: "Details rejected" },
          ]}
        />
      )}

      {formError && <Notice tone="danger" title="Not submitted">{formError}</Notice>}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="size-4 animate-spin" />}
          {live ? "Save and request check" : "Submit for verification"}
        </Button>
      </div>
    </form>
  );
}
