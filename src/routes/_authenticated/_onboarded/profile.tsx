import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Camera, KeyRound, LogOut, Pencil, ShieldCheck, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

import { KycBadge } from "@/components/KycBadge";
import { WalletHandlesCard } from "@/components/profile/WalletHandlesCard";
import { TierBadge } from "@/components/kyc/TierBadge";
import { PinDialog } from "@/components/security/PinDialog";
import { Placeholder } from "@/components/shell/Placeholder";
import { PageHeader, SectionCard } from "@/components/shell/PageHeader";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { getCountry } from "@/lib/countries";
import { kycStatusFor, TIER_BENEFITS } from "@/lib/kyc";
import { useKyc, usePinStatus } from "@/lib/kyc-queries";
import { displayName, profileQueryOptions } from "@/lib/profile";
import { ACCOUNT_TYPE_LABELS } from "@/lib/validation";

export const Route = createFileRoute("/_authenticated/_onboarded/profile")({
  head: () => ({
    meta: [
      { title: "Profile · Eminent Wallet" },
      { name: "description", content: "Your Eminent Wallet account, verification status and details." },
      { property: "og:title", content: "Profile · Eminent Wallet" },
      { property: "og:description", content: "Your Eminent Wallet account, verification status and details." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQueryOptions(context.user.id)),
  component: Profile,
});

const MAX_BYTES = 5 * 1024 * 1024;

function Profile() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(profileQueryOptions(user.id));
  const { signOut } = useAuth();
  const name = displayName(profile);
  const country = getCountry(profile?.country);
  const { data: kyc, tier, mode, isPending: kycPending } = useKyc();
  const { data: pin, isPending: pinPending } = usePinStatus();
  const [pinOpen, setPinOpen] = useState(false);

  const rows: [string, string][] = [
    ["Legal name", [profile?.legal_first_name, profile?.legal_middle_name, profile?.legal_last_name].filter(Boolean).join(" ")],
    ["Email", user.email ?? ""],
    ["Phone", profile?.phone ?? "Not added"],
    ["Account type", profile ? ACCOUNT_TYPE_LABELS[profile.account_type] : ""],
    ["Date of birth", profile?.date_of_birth ? new Date(`${profile.date_of_birth}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : ""],
    ["Country", country?.name ?? ""],
    ["Residential address", [profile?.address_line1, profile?.address_line2, profile?.city, profile?.state_region, profile?.postal_code].filter(Boolean).join(", ")],
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Profile"
        description="Your details, verification and photo."
        actions={
          <Button variant="outline" onClick={signOut} className="rounded-lg">
            <LogOut className="size-4" />
            Sign out
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <AvatarCard initials={initials(name || user.email || "?")} name={name} />

        <SectionCard className="lg:col-span-2">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                KYC / Verification Status · {mode === "live" ? "Live" : "Test"} mode
              </p>
              {kycPending ? (
                <Placeholder className="mt-2 h-7 w-64 rounded-full" />
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  <TierBadge tier={tier} />
                  <KycBadge status={kycStatusFor(kyc?.idStatus)} />
                </div>
              )}
              <p className="mt-3 max-w-md text-sm text-muted-foreground">{TIER_BENEFITS[tier]}</p>
            </div>
            <Button asChild className="rounded-lg">
              <Link to="/verify">
                <ShieldCheck className="size-4" />
                {tier === 2 ? "View verification" : kyc ? "Continue verification" : "Start verification"}
              </Link>
            </Button>
          </div>
        </SectionCard>
      </div>

      <WalletHandlesCard key={profile?.username ?? ""} profile={profile} userId={user.id} />

      <section id="security" className="scroll-mt-20">
        <SectionCard title="Security settings">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
                <KeyRound className="size-[18px]" />
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">Transaction PIN</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {pinPending
                    ? "Checking…"
                    : pin?.lockedUntil
                      ? `Locked after too many wrong tries. Try again after ${new Date(pin.lockedUntil).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`
                      : pin?.isSet
                        ? `Set · required for every transfer and withdrawal${pin.updatedAt ? ` · last changed ${new Date(pin.updatedAt).toLocaleDateString()}` : ""}`
                        : "Not set. You'll need a 4-digit PIN to send money or withdraw."}
                </p>
              </div>
            </div>
            <Button
              variant={pin?.isSet ? "outline" : "default"}
              className="rounded-lg"
              disabled={pinPending || !!pin?.lockedUntil}
              onClick={() => setPinOpen(true)}
            >
              {pin?.isSet ? "Change PIN" : "Set up PIN"}
            </Button>
          </div>
        </SectionCard>
      </section>
      <PinDialog open={pinOpen} onOpenChange={setPinOpen} hasPin={!!pin?.isSet} />

      <SectionCard
        title="Personal details"
        action={
          <Button asChild variant="ghost" size="sm" className="text-success hover:text-success">
            <Link to="/setup">
              <Pencil className="size-3.5" />
              Edit
            </Link>
          </Button>
        }
      >
        <dl className="grid gap-x-8 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="border-t py-3">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-sm font-medium break-words text-foreground">{value || "—"}</dd>
            </div>
          ))}
        </dl>
      </SectionCard>
    </div>
  );
}

function initials(s: string) {
  return s
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

/** Simulated photo management: previews locally, nothing is uploaded yet. */
function AvatarCard({ initials, name }: { initials: string; name: string }) {
  const [preview, setPreview] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file (JPG, PNG or WebP).");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("That photo is over 5 MB. Choose a smaller one.");
      return;
    }
    setPreview(URL.createObjectURL(file));
    toast.success("Photo replaced (preview only)");
  }

  return (
    <SectionCard>
      <div className="flex flex-col items-center text-center">
        <div className="relative">
          <div className="flex size-24 items-center justify-center overflow-hidden rounded-full bg-primary font-display text-2xl font-semibold text-primary-foreground ring-4 ring-success-soft">
            {preview ? (
              <img src={preview} alt="Profile photo preview" className="size-full object-cover" />
            ) : (
              initials
            )}
          </div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            aria-label="Replace photo"
            className="absolute right-0 bottom-0 flex size-8 items-center justify-center rounded-full border-2 border-card bg-success text-success-foreground transition-transform hover:scale-105"
          >
            <Camera className="size-3.5" />
          </button>
        </div>
        <p className="mt-4 font-display text-lg font-semibold text-foreground">{name || "Your profile"}</p>
        <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={onPick} />
        <div className="mt-4 flex gap-2">
          <Button size="sm" variant="outline" className="rounded-lg" onClick={() => inputRef.current?.click()}>
            <Upload className="size-3.5" />
            {preview ? "Replace" : "Upload"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="rounded-lg text-destructive hover:text-destructive"
            disabled={!preview}
            onClick={() => {
              setPreview(null);
              toast("Photo removed (preview only)");
            }}
          >
            <Trash2 className="size-3.5" />
            Remove
          </Button>
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground">Preview only — photos aren't saved yet.</p>
      </div>
    </SectionCard>
  );
}
