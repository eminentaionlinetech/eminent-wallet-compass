import { useQueryClient } from "@tanstack/react-query";
import { AtSign, Copy, Hash, Loader2, Phone } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Field, TextInput } from "@/components/auth/fields";
import { SectionCard } from "@/components/shell/PageHeader";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Profile } from "@/lib/profile";
import { usernameInputSchema } from "@/lib/recipients";

/** Wallet ID, @username and phone: the handles other users can send money to. */
export function WalletHandlesCard({ profile, userId }: { profile: Profile | null; userId: string }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(profile?.username ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Couldn't copy — select and copy it instead.");
    }
  }

  async function save() {
    const parsed = usernameInputSchema.safeParse(value);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the username");
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await supabase
      .from("profiles")
      .update({ username: parsed.data || null })
      .eq("id", userId);
    setBusy(false);
    if (err) {
      setError(err.code === "23505" ? "That username is taken. Try another." : "We couldn't save that. Please try again.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["profile", userId] });
    setEditing(false);
    toast.success(parsed.data ? `Username set to @${parsed.data}` : "Username removed");
  }

  return (
    <SectionCard title="How people pay you">
      <div className="divide-y">
        <Row icon={Hash} label="Wallet ID" hint="Unique to you — it never changes">
          <span className="font-mono text-sm font-semibold tracking-wider">{profile?.wallet_id ?? "—"}</span>
          {profile?.wallet_id && (
            <Button size="sm" variant="ghost" onClick={() => copy(profile.wallet_id!, "Wallet ID")}>
              <Copy className="size-3.5" />
              Copy
            </Button>
          )}
        </Row>

        <div className="py-3">
          {editing ? (
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                void save();
              }}
              className="space-y-2"
            >
              <Field label="Username" error={error ?? undefined} hint="3–20 letters, numbers or underscores. Leave empty to remove.">
                {(p) => (
                  <div className="relative">
                    <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-muted-foreground">@</span>
                    <TextInput
                      {...p}
                      value={value}
                      onChange={(e) => {
                        setValue(e.target.value);
                        setError(null);
                      }}
                      autoCapitalize="none"
                      autoComplete="off"
                      spellCheck={false}
                      maxLength={21}
                      className="pl-8"
                    />
                  </div>
                )}
              </Field>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditing(false);
                    setValue(profile?.username ?? "");
                    setError(null);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={busy}>
                  {busy && <Loader2 className="size-3.5 animate-spin" />}
                  Save username
                </Button>
              </div>
            </form>
          ) : (
            <Row icon={AtSign} label="Username" hint="Easier to share than your Wallet ID" bare>
              <span className="text-sm font-semibold">{profile?.username ? `@${profile.username}` : "Not set"}</span>
              <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
                {profile?.username ? "Change" : "Choose"}
              </Button>
            </Row>
          )}
        </div>

        <Row
          icon={Phone}
          label="Phone number"
          hint={profile?.phone ? "People can also find you by this number" : "Not added, so people can't find you by phone"}
        >
          <span className="text-sm font-semibold">{profile?.phone ?? "Not added"}</span>
        </Row>
      </div>
    </SectionCard>
  );
}

function Row({
  icon: Icon,
  label,
  hint,
  bare,
  children,
}: {
  icon: typeof Hash;
  label: string;
  hint: string;
  bare?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={bare ? "flex items-center gap-3" : "flex items-center gap-3 py-3"}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-[11px] text-muted-foreground/80">{hint}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1 text-foreground">{children}</div>
    </div>
  );
}
