import { CheckCircle2 } from "lucide-react";
import type { ReactNode } from "react";

import { Logo } from "@/components/shell/Logo";

const POINTS = [
  "Encrypted connection on every screen",
  "Test mode by default — nothing real moves until you go live",
  "You approve every transfer",
];

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-[calc(100dvh-2.75rem)] lg:grid-cols-[1fr_1fr]">
      <aside className="surface-inverse relative hidden flex-col justify-between overflow-hidden bg-balance p-12 text-inverse-foreground lg:flex">
        <Logo inverse />
        <div className="max-w-md">
          <h2 className="text-4xl leading-tight font-semibold">
            Your money, held to a higher standard.
          </h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start gap-3 text-sm text-inverse-foreground/85">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="font-mono text-[11px] tracking-[0.2em] text-inverse-muted uppercase">
          Eminent Wallet
        </p>
      </aside>

      <main className="flex items-start justify-center px-5 py-10 sm:items-center md:py-14">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
