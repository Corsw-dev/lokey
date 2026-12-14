"use client";

import { CircleAlert } from "lucide-react";

/** Something threw while rendering. Plain words, one way to try again, and the
 *  error itself never reaches the screen. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col items-center justify-center gap-4 px-4 text-center">
      <CircleAlert size={24} strokeWidth={1.5} aria-hidden="true" className="text-danger" />
      <p role="alert" className="max-w-[36ch] text-body text-pretty text-ink-1">
        Something went wrong loading that. Try again.
      </p>
      <button type="button" onClick={reset} className="btn btn-secondary">
        Try again
      </button>
    </main>
  );
}
