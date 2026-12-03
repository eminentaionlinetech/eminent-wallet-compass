import { useRef, type KeyboardEvent } from "react";

import { CURRENCIES as ALL, type CurrencyCode } from "@/lib/wallet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Segmented currency picker sized for the dark balance card. Arrow keys move between options. */
export function CurrencySelector({
  value,
  onChange,
  codes,
}: {
  value: CurrencyCode;
  onChange: (code: CurrencyCode) => void;
  /** Limit the options; defaults to every supported currency. */
  codes?: readonly CurrencyCode[];
}) {
  const options = codes ? ALL.filter((c) => codes.includes(c.code)) : ALL;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent, index: number) {
    const delta = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = (index + delta + options.length) % options.length;
    const target = options[next];
    if (target) onChange(target.code);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label="Balance currency"
      className="inline-flex rounded-full bg-inverse-foreground/[0.07] p-1"
    >
      {options.map((c, i) => {
        const selected = c.code === value;
        return (
          <Button
            variant="ghost"
            size="sm"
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
          </Button>
        );
      })}
    </div>
  );
}
