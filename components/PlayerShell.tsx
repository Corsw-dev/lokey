"use client";

import type { ReactNode } from "react";
import type { Track } from "@/lib/queue";
import type { useQueue } from "@/lib/useQueue";
import { displayArtist, displayTitle } from "@/lib/player";
import { NowPlaying } from "./NowPlaying";
import { SiteFooter, SiteHeader, pageFrame, type NavLink } from "./SiteChrome";
import { ThemeSwitch } from "./ThemeSwitch";
import { TrackList } from "./TrackList";
import { Wave } from "./Wave";
import { YouTubePlayer } from "./YouTubePlayer";
import { Controls, Seek } from "./Transport";

type Props = {
  /** What `useQueue` returned for `tracks`. The page owns the hook; the shell only lays it out. */
  queue: ReturnType<typeof useQueue>;
  tracks: Track[];
  links: NavLink[];
  /** Small caption in the header, before the links (the clock). */
  meta?: ReactNode;
  /** The page's own name, as the h1 in the header (a playlist). Omit on the home page. */
  title?: ReactNode;
  /** Small caption above the queue ("32 in rotation"). */
  railTitle: ReactNode;
  /** Phone-only footer links. */
  footer?: ReactNode;
  /** Below the dock on desktop, after the queue on a phone (the owner's playlist editor). */
  below?: ReactNode;
};

/** A track's hook window, read from the track itself. Tracks only carry one
 *  once hooks exist (`s` and `e`, in seconds); until then this is undefined and
 *  nothing about hooks is drawn. Real data only. */
function hookOf(track: Track, duration: number) {
  const cue = track as Track & { s?: number; e?: number };
  if (typeof cue.s !== "number" && typeof cue.e !== "number") return undefined;
  return { start: cue.s ?? 0, end: cue.e ?? duration };
}

/** The listening room, one shell for the home page and a playlist.
 *
 *  From `lg` the page is exactly `100dvh`, three rows: header (48px), stage
 *  (the player, fitted by contain), dock (64px, solid). From `xl` a 300px rail
 *  of the queue sits beside the stage. Below `lg` it stacks: header, video,
 *  the wave in its own strip, now-playing, controls, the queue.
 *
 *  Header and dock are solid bars above and below the video, so nothing covers
 *  YouTube's controls. The one thing over the player is the decorative wave,
 *  confined to its middle band. */
export function PlayerShell({ queue, tracks, links, meta, title, railTitle, footer, below }: Props) {
  const { hostRef, ready, playing, elapsed, duration, index, track, notice, skip, toggle, pick, seek } = queue;
  const hook = hookOf(track, duration);

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader links={links} title={title} meta={meta} />

      <main
        id="main"
        className="lg:grid lg:grid-cols-[minmax(0,1fr)] lg:grid-rows-[calc(100dvh_-_112px)_64px_auto] xl:grid-cols-[minmax(0,1fr)_300px]"
      >
        {/* STAGE: the real player, never cropped. Width is whichever is smaller,
            the space beside it or the height that keeps it 16:9 in the space above
            and below, so it is contained and letterboxed in canvas colour. */}
        <section aria-label="Player" className="lg:col-start-1 lg:row-start-1 lg:flex lg:min-h-0 lg:items-center lg:justify-center lg:p-3">
          <div className="relative w-full lg:w-[min(100%,calc((100dvh_-_136px)*16/9))]">
            <YouTubePlayer hostRef={hostRef} flush className="lg:rounded-control" />
            {/* Decorative, driven by play/pause only: see Wave.tsx. Over the video
                from lg, in the middle band (top 15% and bottom 22% stay clear of
                YouTube's title bar and controls); its own strip below on a phone. */}
            <Wave
              playing={playing}
              seed={track.yt}
              hook={Boolean(hook)}
              className="max-lg:h-24 max-lg:bg-canvas lg:absolute lg:inset-x-0 lg:top-[15%] lg:z-[111] lg:h-[63%]"
            />
          </div>
        </section>

        {/* DOCK: solid, nothing over the video. */}
        <section
          aria-label="Now playing"
          className="flex flex-col gap-2 border-t border-hairline bg-surface px-4 py-3 lg:col-span-full lg:row-start-2 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1fr)] lg:items-center lg:gap-6 lg:px-6 lg:py-0"
        >
          <NowPlaying
            dock
            title={displayTitle(track)}
            artist={displayArtist(track)}
            elapsed={elapsed}
            duration={duration}
            playing={playing}
            notice={notice}
            hook={hook}
          />

          <div className="flex min-w-0 items-center gap-2 lg:gap-3">
            <Controls
              playing={playing}
              ready={ready}
              onPrev={() => skip(-1)}
              onNext={() => skip(1)}
              onToggle={toggle}
            />
            <div className="min-w-0 flex-1">
              <Seek id="seek-dock" elapsed={elapsed} duration={duration} onSeek={seek} times={false} inlineTimes hook={hook} />
            </div>
          </div>

          {/* Room for a Hooks switch beside the theme control. */}
          <div className="flex items-center justify-end gap-3 max-lg:hidden">
            <ThemeSwitch name="theme-dock" />
          </div>
        </section>

        {/* RAIL: the queue. Beside the stage from xl, below the dock at lg, last on a
            phone. The top 216px of the rail stays empty from xl: another branch adds
            a 200 x 200 "Up next" tile there. */}
        <aside
          aria-label="Queue"
          className="flex min-h-0 flex-col lg:col-span-full lg:row-start-3 lg:max-xl:w-full lg:max-xl:max-w-2xl lg:max-xl:justify-self-center xl:col-span-1 xl:col-start-2 xl:row-start-1 xl:overflow-hidden xl:border-l xl:border-hairline xl:pt-[216px]"
        >
          <p className="num flex min-h-9 flex-col justify-center px-4 py-2 text-caption text-ink-3">{railTitle}</p>
          <TrackList tracks={tracks} index={index} playing={playing} onPick={pick} />
        </aside>
      </main>

      {below && <div className={`${pageFrame("form")} pb-10 empty:hidden`}>{below}</div>}

      <SiteFooter mobileOnly>{footer}</SiteFooter>
    </div>
  );
}
