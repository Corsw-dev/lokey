"use client";

import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { Track } from "@/lib/queue";
import { useQueue } from "@/lib/useQueue";
import { displayArtist, displayTitle } from "@/lib/player";
import { Eq } from "./Eq";
import { NowPlaying } from "./NowPlaying";
import { SiteFooter, SiteHeader, pageFrame } from "./SiteChrome";
import { YouTubePlayer } from "./YouTubePlayer";
import { Seek, Controls } from "./Transport";

type Props = {
  title: string;
  tracks: Track[];
  /** Shown under the title — a share code, or a curator's note. */
  note?: string;
  back: { href: string; label: string };
  /** Edit controls, rendered only when the viewer owns the playlist. */
  editor?: ReactNode;
};

/** One player for anything that is just a list of tracks: curated rooms and
 *  shared playlists both land here. Plain canvas, no footage: the list is the
 *  content, and the player is the only picture on the page. */
export function Room({ title, tracks, note, back, editor }: Props) {
  const { hostRef, ready, playing, elapsed, duration, index, track, notice, skip, toggle, pick, seek } =
    useQueue(tracks);

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader size="narrow" links={[{ href: back.href, label: back.label }]} />

      <main id="main" className={`${pageFrame("narrow")} flex flex-1 flex-col py-8 sm:py-12`}>
        <h1 className="bc-title text-[clamp(1.75rem,5vw,2.75rem)] text-ink-1">{title}</h1>
        {note && <p className="num mt-2 text-caption text-ink-3">{note}</p>}

        <YouTubePlayer hostRef={hostRef} className="mt-6" />

        <div className="mt-4">
          <NowPlaying
            title={displayTitle(track)}
            artist={displayArtist(track)}
            elapsed={elapsed}
            duration={duration}
            playing={playing}
          />
        </div>

        <div className="mt-2">
          <Seek id="seek-room-list" elapsed={elapsed} duration={duration} onSeek={seek} times={false} />
        </div>

        <div className="mt-1 flex justify-center">
          <Controls
            playing={playing}
            ready={ready}
            onPrev={() => skip(-1)}
            onNext={() => skip(1)}
            onToggle={toggle}
          />
        </div>

        <p role="status" aria-live="polite" className="mt-3 min-h-5 text-center text-body-sm text-ink-2">
          {notice}
        </p>

        <details className="group mt-4 border-t border-hairline">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-label text-ink-2 hover:text-ink-1 [&::-webkit-details-marker]:hidden">
            <span>
              Tracklist · <span className="num">{tracks.length}</span>
            </span>
            <ChevronDown
              size={16}
              strokeWidth={1.75}
              aria-hidden="true"
              className="transition-transform group-open:rotate-180"
            />
          </summary>
          <ol>
            {tracks.map((t, i) => (
              <li key={`${t.yt}-${i}`} className="border-t border-hairline">
                <button
                  type="button"
                  onClick={() => pick(i)}
                  aria-current={i === index ? "true" : undefined}
                  className={`flex min-h-12 w-full items-center gap-3 px-2 text-left transition-colors ${
                    i === index ? "bg-accent-wash text-ink-1" : "text-ink-2 hover:bg-well hover:text-ink-1"
                  }`}
                >
                  <span className="num flex w-6 shrink-0 justify-center text-caption">
                    {i === index ? (
                      <span className="text-accent-strong">
                        <Eq on={playing} />
                      </span>
                    ) : (
                      String(i + 1).padStart(2, "0")
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-body-sm">{displayTitle(t)}</span>
                </button>
              </li>
            ))}
          </ol>
        </details>

        {editor}
      </main>

      <SiteFooter size="narrow" />
    </div>
  );
}
