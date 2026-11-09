import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

/** Shimmering loading placeholder. Decorative; wrap regions in aria-busy containers. */
export function Placeholder({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden className={cn("shimmer rounded-md", className)} style={style} />;
}

/** Bar-chart shaped placeholder; heights are percentages. */
export function PlaceholderBars({ heights, className }: { heights: number[]; className?: string }) {
  return (
    <div className={cn("flex items-end gap-1.5", className)}>
      {heights.map((h, i) => (
        <Placeholder key={i} className="flex-1 rounded-sm" style={{ height: `${h}%` }} />
      ))}
    </div>
  );
}

export function PlaceholderRow() {
  return (
    <div className="flex items-center gap-3 py-3">
      <Placeholder className="size-10 shrink-0 rounded-full" />
      <div className="flex-1 space-y-2">
        <Placeholder className="h-3.5 w-2/5" />
        <Placeholder className="h-3 w-1/4" />
      </div>
      <div className="flex flex-col items-end gap-2">
        <Placeholder className="h-3.5 w-16" />
        <Placeholder className="h-3 w-10" />
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only">Loading page</span>
      <div className="space-y-2">
        <Placeholder className="h-3 w-24" />
        <Placeholder className="h-8 w-56" />
      </div>
      <Placeholder className="h-44 w-full rounded-2xl" />
      <div className="grid gap-4 md:grid-cols-3">
        <Placeholder className="h-28 rounded-xl" />
        <Placeholder className="h-28 rounded-xl" />
        <Placeholder className="h-28 rounded-xl" />
      </div>
    </div>
  );
}
