"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { Grooves } from "./Grooves";

/** Empty: nothing is wrong, nothing is here yet. A small groove drawing, one
 *  sentence about what will appear, and at most one action. */
export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-5 px-4 py-12 text-center">
      <Grooves className="h-20 w-auto" />
      <p className="max-w-[36ch] text-body text-pretty text-ink-2">{children}</p>
      {action}
    </div>
  );
}

/** Error: something failed, and it says so in plain words. Never HTTP text,
 *  and never dressed up as an empty state. */
export function ErrorState({ children }: { children: ReactNode }) {
  const router = useRouter();
  return (
    <div role="alert" className="flex flex-col items-center gap-4 px-4 py-12 text-center">
      <CircleAlert size={24} strokeWidth={1.5} aria-hidden="true" className="text-danger" />
      <p className="max-w-[36ch] text-body text-pretty text-ink-1">{children}</p>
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
