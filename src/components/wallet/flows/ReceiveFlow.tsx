import { useQuery } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { toast } from "sonner";

import { Placeholder } from "@/components/shell/Placeholder";
import { Button } from "@/components/ui/button";
import { CurrencySelector } from "@/components/wallet/CurrencySelector";
import { CurrencyAccountCard } from "@/components/wallet/CurrencyAccountCard";
import { WALLET_CURRENCIES, isWalletCurrency, type WalletCurrency } from "@/lib/fx";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { profileQueryOptions } from "@/lib/profile";

export function ReceiveFlow({ onClose, currency: initial = "USD" }: { onClose: () => void; currency?: WalletCurrency }) {
  const [currency, setCurrency] = useState<WalletCurrency>(initial);
  const { user } = useAuth();
  const { data: profile, isPending } = useQuery({ ...profileQueryOptions(user?.id ?? ""), enabled: !!user });

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Couldn't copy — select and copy it instead.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border p-4">
        <p className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">From another Eminent Wallet</p>
        {isPending ? (
          <Placeholder className="mt-2 h-6 w-40" />
        ) : (
          <div className="mt-1 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-lg font-semibold tracking-wider text-foreground">{profile?.wallet_id ?? "—"}</p>
              <p className="truncate text-xs text-muted-foreground">
                Wallet ID{profile?.username ? ` · @${profile.username}` : ""}
                {profile?.phone ? " · or your phone number" : ""}
              </p>
            </div>
            {profile?.wallet_id && (
              <Button size="sm" variant="ghost" onClick={() => profile?.wallet_id && copy(profile.wallet_id, "Wallet ID")}>
                <Copy className="size-3.5" />
                Copy
              </Button>
            )}
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          Other users can send to your Wallet ID, @username or phone number, with no transfer fee.
        </p>
      </div>

      <div>
        <p className="mb-2 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">From any bank</p>
        <div className="surface-inverse mb-3 rounded-xl bg-balance p-2 text-inverse-foreground">
          <CurrencySelector value={currency} onChange={(c) => isWalletCurrency(c) && setCurrency(c)} codes={WALLET_CURRENCIES} />
        </div>
        <CurrencyAccountCard currency={currency} onNavigate={onClose} />
      </div>

      <div className="flex justify-end">
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
