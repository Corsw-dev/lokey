"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Pill } from "./Pill";

/** Empty: nothing is wrong, nothing is here yet. One plain sentence in a card,
 *  and at most one action. */
export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="card p-5">
      <p className="max-w-[44ch] text-pretty text-fg-2">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Error: something failed, and it says so in a plain sentence. Never HTTP text,
 *  and never dressed up as an empty state. Announced to screen readers. */
export function ErrorState({ children }: { children: ReactNode }) {
  const router = useRouter();
  return (
    <div role="alert" className="card p-5">
      <p className="max-w-[44ch] text-pretty text-fg">{children}</p>
      <div className="mt-4">
        <Pill variant="outline" onClick={() => router.refresh()}>
          Try again
        </Pill>
      </div>
    </div>
  );
}

/** Turns whatever a failed request threw into a sentence a person can use.
 *  Our own errors (a plain `Error` with a message) are tidied into a sentence;
 *  browser and library errors ("Failed to fetch", JSON parse failures) are
 *  never shown. */
export function plainError(e: unknown, fallback: string): string {
  if (e instanceof TypeError) return "Can't reach Lokey. Check your connection and try again.";
  if (e instanceof Error && Object.getPrototypeOf(e) === Error.prototype && e.message.trim()) {
    const m = e.message.trim();
    const sentence = m.charAt(0).toUpperCase() + m.slice(1);
    return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
  }
  return fallback;
}

/** Loading: a block shaped like what it stands in for. `className` sets the
 *  size; it is a card's 16px radius unless `className` names a radius. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton ${/\brounded/.test(className) ? "" : "rounded-md"} ${className}`} />;
}

/** Loading for a list page: the two-column card grid, as skeleton cards. */
export function SkeletonCards({ count = 6 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="grid gap-3 sm:grid-cols-2">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-[92px]" />
      ))}
    </div>
  );
}
