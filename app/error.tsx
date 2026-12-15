"use client";

import { Pill } from "@/components/Pill";
import { TopBar } from "@/components/TopBar";

/** Something threw while rendering. Plain words, one way to try again, and the
 *  error itself never reaches the screen. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="min-h-dvh">
      <TopBar />
      <main id="main" className="frame pb-16 pt-4">
        <h1 className="display text-balance text-page">Something went wrong</h1>
        <div role="alert" className="card mt-8 p-5">
          <p className="max-w-[44ch] text-pretty text-fg">Something went wrong loading that. Try again.</p>
          <div className="mt-4">
            <Pill variant="solid" onClick={reset}>
              Try again
            </Pill>
          </div>
        </div>
      </main>
    </div>
  );
}
