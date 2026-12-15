"use client";

import { useMemo } from "react";
import { barStates, seededBars } from "@/lib/heat";
import type { Preview } from "@/lib/rooms";
import { inTag } from "@/lib/setlist";
import { useHook } from "@/lib/useHook";

const BARS = 56;
/** The decorative strip's lit stretch, as fractions of its length (a stand-in for a hook window). */
const WINDOW = { start: 31.6, end: 49.1 };
const TONE = { off: "bg-bar-off", on: "bg-bar-on", played: "bg-accent" } as const;

/** How the highlighted room will look and play: a faded cover, its name, one
 *  line about it, a short bar strip, and its first songs with where each comes in.
 *
 *  The bars are DECORATIVE (a seeded pattern from `preview.seed`, aria-hidden):
 *  there is no song to read replay data from yet. Everything else is real.
 *  Rows are plain text; while Yours is still fetching they are skeletons, and
 *  if there is nothing to show the panel is just its name and line. */
export function PreviewPanel({ preview, className = "" }: { preview: Preview; className?: string }) {
  // The tags follow the Hooks switch, as the set's do: hooks off, every song is FULL.
  const hooks = useHook();
  const bars = useMemo(() => {
    const heights = seededBars(preview.seed, BARS);
    const states = barStates(BARS, WINDOW, 0, 100);
    return heights.map((h, i) => ({ h, state: states[i] }));
  }, [preview.seed]);

  return (
    <section
      aria-label={`Preview of ${preview.name}`}
      className={`relative overflow-hidden rounded-lg border-2 border-line bg-card ${className}`}
    >
      {preview.wash && (
        <div aria-hidden="true" className="preview-wash pointer-events-none absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={preview.wash}
            src={`https://i.ytimg.com/vi/${preview.wash}/mqdefault.jpg`}
            alt=""
            decoding="async"
            draggable={false}
            className="size-full scale-110 object-cover opacity-25 blur-xl"
          />
        </div>
      )}
      <div className="relative p-4">
        <p className="cap">Preview</p>
        <h2 className="display mt-2 text-[1.75rem] leading-none">{preview.name}</h2>
        <p className="mt-1.5 text-xs text-fg-2">{preview.description}</p>

        <div aria-hidden="true" className="mb-1 mt-4 flex h-[38px] items-center gap-[2px]">
          {bars.map((b, i) => (
            <i key={i} className={`block flex-1 rounded-full ${TONE[b.state]}`} style={{ height: `${Math.round(b.h * 100)}%` }} />
          ))}
        </div>

        {preview.loading ? (
          <div aria-hidden="true" className="grid gap-1.5 pt-1">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-9 animate-pulse rounded-sm bg-line-soft" />
            ))}
          </div>
        ) : (
          preview.songs.length > 0 && (
            <ol>
              {preview.songs.map((s, i) => (
                <li
                  key={`${s.id}-${i}`}
                  className={`flex items-center gap-2.5 border-t-2 border-line-soft py-1.5 text-xs ${i === 0 ? "text-accent" : "text-fg"}`}
                >
                  <span className={`display w-[18px] shrink-0 text-sm ${i === 0 ? "text-accent" : "text-fg-3"}`}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {s.title}
                    <em className="ml-2 not-italic text-fg-3">{s.artist}</em>
                  </span>
                  <span className="display shrink-0 text-sm text-fg-3">{s.tag ?? inTag(s, hooks)}</span>
                </li>
              ))}
            </ol>
          )
        )}
      </div>
    </section>
  );
}
