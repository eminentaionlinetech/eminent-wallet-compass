import { useRef, type KeyboardEvent } from "react";

import { CURRENCIES, type CurrencyCode } from "@/lib/wallet";
import { cn } from "@/lib/utils";

/** Segmented currency picker sized for the dark balance card. Arrow keys move between options. */
export function CurrencySelector({
  value,
  onChange,
}: {
  value: CurrencyCode;
  onChange: (code: CurrencyCode) => void;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent, index: number) {
    const delta = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = (index + delta + CURRENCIES.length) % CURRENCIES.length;
    const target = CURRENCIES[next];
    if (target) onChange(target.code);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label="Balance currency"
      className="inline-flex rounded-full bg-inverse-foreground/[0.07] p-1"
    >
      {CURRENCIES.map((c, i) => {
        const selected = c.code === value;
        return (
          <button
            key={c.code}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={c.name}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(c.code)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              "rounded-full px-3 py-1.5 font-mono text-[11px] font-semibold tracking-wider transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              selected
                ? "bg-inverse-foreground text-inverse shadow-sm"
                : "text-inverse-muted hover:text-inverse-foreground",
            )}
          >
            {c.code}
          </button>
        );
      })}
    </div>
  );
}
