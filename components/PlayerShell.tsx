"use client";

import type { ReactNode } from "react";
import type { Track } from "@/lib/queue";
import type { useQueue } from "@/lib/useQueue";
import { displayArtist, displayTitle } from "@/lib/player";
import { Ambient } from "./Ambient";
import { Deck, UpNext } from "./Decks";
import { HookSwitch } from "./HookSwitch";
import { NowPlaying } from "./NowPlaying";
import { SiteFooter, SiteHeader, pageFrame, type NavLink } from "./SiteChrome";
import { ThemeSwitch } from "./ThemeSwitch";
import { TrackList } from "./TrackList";
import { Wave } from "./Wave";
import { Controls, Seek } from "./Transport";

type Queue = ReturnType<typeof useQueue>;

type Props = {
  /** What `useQueue` returned for `tracks`. The page owns the hook; the shell only lays it out. */
  queue: Queue;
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

/** What the page shows about the current track's hook. `end` is absent when it
 *  plays to the end; `auto` when the auto-pick found it rather than a person. */
type HookView = { start: number; end?: number; auto?: boolean };

/** The current track's hook window. The queue hands over its own `cue` (which
 *  also says whether it was picked automatically) once that exists; until then,
 *  and for a track with only hand-set times, it is read off the track. Real
 *  data only: no cue, no hook UI. */
function cueOf(queue: Queue, track: Track): HookView | undefined {
  const cue = (queue as { cue?: { start: number; end: number; auto: boolean } | null }).cue;
  if (cue) return { start: cue.start, end: cue.end, auto: cue.auto };
  if (track.start === undefined && track.end === undefined) return undefined;
  return { start: track.start ?? 0, end: track.end };
}

/** The listening room, one shell for the home page and a playlist.
 *
 *  From `lg` the page is exactly `100dvh`: header (48px), stage (the live
 *  player, fitted by contain, over an ambient wash), dock (72px, solid). From `xl` a 300px rail of the
 *  queue sits beside the stage, with the idle player in the top of it. Below
 *  `lg` it stacks: live player, the wave in its own strip, the dock, the idle
 *  player, the queue.
 *
 *  THE RULE: the two decks are direct children of `<main>`, always in the same
 *  order (deck 0, then deck 1), and they are never re-parented. Which one is
 *  live changes only the classes on it, so a swap is pure CSS and no iframe
 *  reloads. Everything below that decides where a deck goes depends on `onAir`.
 *
 *  Header and dock are solid bars above and below the video, so nothing covers
 *  YouTube's controls. The one thing over a player is the decorative wave, in a
 *  middle band of the live one. */
export function PlayerShell({ queue, tracks, links, meta, title, railTitle, footer, below }: Props) {
  const { decks, ready, playing, elapsed, duration, index, track, notice, skip, toggle, pick, seek } = queue;
  const cue = cueOf(queue, track);
  // With hooks on, the seek bar is the hook (its length is the window), so a
  // strip of the window inside the full track would contradict it: it shows
  // only with hooks off, when the bar is the whole track.
  const strip = cue && !queue.hook ? { start: cue.start, end: cue.end ?? duration, auto: cue.auto } : undefined;

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader links={links} title={title} meta={meta} />

      <main
        id="main"
        className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)] lg:grid-rows-[calc(100dvh_-_120px)_72px_auto_auto] xl:grid-cols-[minmax(0,1fr)_300px]"
      >
        {/* The ambient wash: the track's own thumbnail, blurred, behind the stage. */}
        <Ambient id={track.yt} />

        {([0, 1] as const).map((id) => {
          if (id === 1 && decks.mode === "single") return null;
          const onAir = id === decks.live;
          return onAir ? (
            // LIVE: the stage. The real player, never cropped. Width is whichever
            // is smaller, the space beside it or the height that keeps it 16:9 in
            // the space above and below, so it is contained and letterboxed in
            // canvas colour.
            <Deck
              key={id}
              hostRef={decks.hosts[id]}
              className="max-lg:order-1 lg:col-start-1 lg:row-start-1 lg:flex lg:min-h-0 lg:items-center lg:justify-center lg:p-4"
              innerClassName="w-full lg:w-[min(100%,calc((100dvh_-_152px)*16/9))]"
              flush
              playerClassName="lg:rounded-card lg:outline lg:outline-1 lg:outline-hairline"
            >
              {/* Decorative, driven by play/pause only: see Wave.tsx. Over the video
                  from lg, in the middle band (top 17% and bottom 27% stay clear of
                  YouTube's title bar and controls), and only while playing; its own
                  strip below on a phone. */}
              <Wave
                playing={playing}
                seed={track.yt}
                hook={Boolean(cue)}
                className="transition-opacity duration-300 ease-out max-lg:h-24 max-lg:bg-canvas lg:absolute lg:inset-x-0 lg:top-[17%] lg:z-[111] lg:h-[56%] lg:data-[playing=false]:opacity-0"
              />
            </Deck>
          ) : (
            // IDLE: the next track, warming up, and still on screen. From xl it is
            // the rail's reserved top slot (an "Up next" row of 32px, the player
            // 300 x 200, a hairline under it: 233 in all). From lg to xl it is its
            // own row between the dock and the queue; on a phone it comes after
            // the dock. Never under 200 x 200.
            <Deck
              key={id}
              hostRef={decks.hosts[id]}
              className="max-lg:order-3 max-lg:px-4 max-lg:pt-3 lg:col-start-1 lg:row-start-3 lg:px-6 lg:pt-3 xl:relative xl:z-10 xl:col-start-2 xl:row-start-1 xl:self-start xl:border-b xl:border-hairline xl:p-0"
              innerClassName="w-60 max-w-full xl:w-full"
              playerClassName="outline outline-1 outline-hairline xl:rounded-none xl:outline-0"
              header={<UpNext track={decks.next} className="w-60 max-w-full xl:w-full xl:border-b xl:border-hairline xl:px-4" />}
            />
          );
        })}

        {/* DOCK: solid, nothing over the video. */}
        <section
          aria-label="Now playing"
          className="flex flex-col gap-3 border-t border-hairline bg-surface px-4 py-3 max-lg:order-2 lg:col-span-full lg:row-start-2 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_auto] lg:items-center lg:gap-8 lg:px-6 lg:py-0"
        >
          <NowPlaying
            dock
            videoId={track.yt}
            title={displayTitle(track)}
            artist={displayArtist(track)}
            elapsed={elapsed}
            duration={duration}
            playing={playing}
            notice={notice}
            hook={cue}
          />

          <div className="flex min-w-0 items-center gap-3 lg:gap-5">
            <Controls
              playing={playing}
              ready={ready}
              onPrev={() => skip(-1)}
              onNext={() => skip(1)}
              onToggle={toggle}
            />
            <div className="min-w-0 flex-1">
              <Seek id="seek-dock" elapsed={elapsed} duration={duration} onSeek={seek} times={false} inlineTimes hook={strip} />
            </div>
          </div>

          {/* The Hooks switch, beside the theme control. It renders nothing when no
              track has a cue. Below lg it has the row to itself (the theme control
              is in the footer there). */}
          <div className="flex items-center justify-end gap-3 max-lg:hidden">
            <HookSwitch tracks={tracks} />
            <ThemeSwitch name="theme-dock" />
          </div>
          <div className="flex lg:hidden empty:hidden">
            <HookSwitch tracks={tracks} />
          </div>
        </section>

        {/* RAIL: the queue. Beside the stage from xl, below the idle deck at lg, last
            on a phone. From xl the idle deck sits in the same cell, over this padding:
            the top 240px of the rail is its slot, so the list starts below it. */}
        <aside
          aria-label="Queue"
          className="flex min-h-0 flex-col max-lg:order-4 lg:col-span-full lg:row-start-4 lg:max-xl:w-full lg:max-xl:max-w-2xl lg:max-xl:justify-self-center xl:col-span-1 xl:col-start-2 xl:row-start-1 xl:overflow-hidden xl:border-l xl:border-hairline xl:pt-[240px]"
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
