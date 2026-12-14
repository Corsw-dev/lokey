"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { Grooves } from "./Grooves";

/** Empty: nothing is wrong, nothing is here yet. A 96px groove glyph, one line
 *  about what will appear, and at most one action. Left-aligned, compact. */
export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 py-6">
      <Grooves className="h-[50px] w-24" />
      <p className="max-w-[44ch] text-body-sm text-pretty text-ink-2">{children}</p>
      {action}
    </div>
  );
}

/** Error: something failed, and it says so in plain words. Never HTTP text,
 *  and never dressed up as an empty state. */
export function ErrorState({ children }: { children: ReactNode }) {
  const router = useRouter();
  return (
    <div role="alert" className="flex flex-col items-start gap-3 py-6">
      <p className="flex max-w-[44ch] items-start gap-2 text-body-sm text-pretty text-ink-1">
        <CircleAlert size={16} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-danger" />
        {children}
      </p>
      <button type="button" onClick={() => router.refresh()} className="btn btn-secondary">
        Try again
      </button>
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

/** Loading: a block that matches the layout it stands in for. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} />;
}
