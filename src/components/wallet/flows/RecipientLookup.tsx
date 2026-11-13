import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, AtSign, Hash, Loader2, Phone, Search, UserRound } from "lucide-react";
import { useState } from "react";

import { Field, TextInput } from "@/components/auth/fields";
import { TierBadge } from "@/components/kyc/TierBadge";
import { Button } from "@/components/ui/button";
import { useApp } from "@/lib/app-context";
import {
  LOOKUP_LABELS,
  LOOKUP_METHODS,
  LOOKUP_PLACEHOLDERS,
  lookupErrorMessage,
  normalizeHandle,
  type LookupMethod,
  type RecipientPreview,
} from "@/lib/recipients";
import { cn } from "@/lib/utils";
import { lookupRecipient } from "@/lib/wallet-accounts.functions";

const ICONS: Record<LookupMethod, typeof Hash> = { wallet_id: Hash, phone: Phone, username: AtSign };

/** Step 1 of a wallet transfer: find the recipient and show their verified name before any amount. */
export function RecipientLookup({ onFound }: { onFound: (r: RecipientPreview) => void }) {
  const { mode } = useApp();
  const lookup = useServerFn(lookupRecipient);
  const [by, setBy] = useState<LookupMethod>("wallet_id");
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function find() {
    const norm = normalizeHandle(by, value);
    if (!norm.ok) {
      setError(norm.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await lookup({ data: { environment: mode, by, value } });
      if (res.outcome === "found") onFound(res.recipient);
      else setError(lookupErrorMessage(res.outcome, by));
    } catch {
      setError(lookupErrorMessage("error", by));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void find();
      }}
      className="space-y-3"
    >
      <div role="radiogroup" aria-label="Find recipient by" className="grid grid-cols-3 gap-1.5">
        {LOOKUP_METHODS.map((m) => {
          const Icon = ICONS[m];
          const active = m === by;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                setBy(m);
                setError(null);
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold transition-colors",
                active ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-3.5 shrink-0" />
              <span className="truncate">{LOOKUP_LABELS[m]}</span>
            </button>
          );
        })}
      </div>

      <Field label={`Recipient's ${LOOKUP_LABELS[by].replace("@", "").toLowerCase()}`} error={error ?? undefined}>
        {(p) => (
          <TextInput
            {...p}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            placeholder={LOOKUP_PLACEHOLDERS[by]}
            inputMode={by === "phone" ? "tel" : "text"}
            autoCapitalize={by === "wallet_id" ? "characters" : "none"}
            autoComplete="off"
            spellCheck={false}
            className={by === "wallet_id" ? "font-mono tracking-wider" : undefined}
          />
        )}
      </Field>

      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
        {busy ? "Looking up…" : "Find recipient"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        We'll show the account holder's verified name so you can check it's the right person.
      </p>
    </form>
  );
}

/** The confirmed recipient: legal name, tier badge and handle. */
export function RecipientCard({ recipient, onChange }: { recipient: RecipientPreview; onChange: () => void }) {
  return (
    <div className="space-y-2">
      <div className="animate-page-in rounded-xl border border-success/40 bg-success-soft/40 p-4">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <UserRound className="size-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">Sending to</p>
            <p className="truncate text-base font-semibold text-foreground">{recipient.name}</p>
            <p className="truncate font-mono text-xs text-muted-foreground">
              {recipient.username ? `@${recipient.username} · ` : ""}
              {recipient.walletId}
            </p>
            <TierBadge tier={recipient.tier} className="mt-2" />
          </div>
          <Button type="button" size="sm" variant="ghost" onClick={onChange}>
            Change
          </Button>
        </div>
      </div>
      {recipient.tier === 0 && (
        <p role="alert" className="flex gap-2 rounded-lg bg-warning/15 px-3 py-2 text-xs text-foreground">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning-foreground" />
          This person hasn't verified their identity yet. Only send money to people you know.
        </p>
      )}
    </div>
  );
}
