"use client";

import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import type { Track } from "@/lib/queue";
import { useQueue } from "@/lib/useQueue";
import { clampSeek } from "@/lib/heat";
import { offersPlayFull } from "@/lib/playFull";
import { displayArtist, displayTitle } from "@/lib/player";
import { hookMinutes, inTag, songCount } from "@/lib/setlist";
import { BarStrip } from "./BarStrip";
import { CoverWash } from "./CoverWash";
import { Deck } from "./Decks";
import { HookSwitch } from "./HookSwitch";
import { Pill } from "./Pill";
import { SetRow } from "./SetRow";
import { TopBar } from "./TopBar";
import type { NavLink } from "./TopBar";

type Props = {
  /** The room's or playlist's name. It is the page's h1 (read by screen
   *  readers; the song is the big text) and names the setlist. */
  name: string;
  tracks: Track[];
  links?: NavLink[];
  /** The owner's playlist editor, shown below the set. */
  editor?: ReactNode;
};

/** The set: one screen for the built-in room and for any playlist.
 *
 *  Left: what is playing (overline, title, artist), the bar strip, three pills,
 *  then the setlist under both columns. Right (from `lg`): the two YouTube
 *  tiles, ON AIR with an accent edge and UP NEXT. On a phone the tiles stack
 *  under the pills, each 240 x 200, and the setlist follows.
 *
 *  THE RULE (same as the old PlayerShell): the two decks are rendered here,
 *  always deck 0 then deck 1, in one container, and are never moved. Which one
 *  is on air changes only the grid row they sit in (`row-start-*`) and the edge
 *  colour, so a swap is pure CSS and no iframe reloads. In single mode (iPhone,
 *  iPad) there is one tile.
 *
 *  Compliance, unchanged: both tiles always visible, at least 200 x 200 (the
 *  player inside has `min-h-[200px]`), controls on, nothing drawn over either.
 *  The cover wash is behind everything. */
export function SetScreen({ name, tracks, links = [], editor }: Props) {
  // Playlists and the built-in room are songs and sets: auto-pick finds each
  // song's hook and its replay heat. Sets over 15 minutes are never cut.
  const q = useQueue(tracks, { autoPick: true });
  const { decks, track, index, effective, heat, cue, hook, playFull, setPlayFull, playing, ready, notice, video } = q;

  // The hook window the strip shows; null = the whole song (hooks off, no hook, Play full).
  const win = cue && !playFull ? { start: cue.start, end: cue.end } : null;
  const minutes = hook ? hookMinutes(effective) : null;

  return (
    <div className="relative isolate min-h-dvh overflow-hidden">
      <CoverWash videoId={track.yt} />

      <TopBar step="2 / 2" links={links}>
        <HookSwitch />
      </TopBar>

      {/* Right column: 31%, but never under 360px (a 200px-tall 16:9 tile is 356 wide, plus its 2px edge),
          or between 1024 and ~1100px the tiles run past the page edge and the overflow-hidden root clips them. */}
      <main id="main" className="frame grid grid-cols-[minmax(0,1fr)] gap-x-10 pb-20 pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(360px,31%)]">
        <h1 className="sr-only">{name}</h1>

        <section aria-label="Now playing" className="min-w-0 lg:col-start-1 lg:row-start-1">
          <p className="kicker mt-4">
            Now playing · {index + 1} of {tracks.length}
          </p>
          <h2 className="display mt-3 line-clamp-3 text-balance text-set">{displayTitle(track)}</h2>
          <p className="mt-2 text-fg-2">{displayArtist(track)}</p>
          <p role="status" aria-live="polite" className="mt-1 min-h-5 text-sm text-accent">
            {notice}
          </p>

          <BarStrip
            videoId={track.yt}
            heat={heat}
            hook={win}
            elapsed={video.elapsed}
            duration={video.duration}
            // The engine ends a hooked song at OUT, so a seek past it would skip to the next song.
            onSeek={(s) => video.seek(clampSeek(s, win))}
          />

          <div className="mt-4 flex flex-wrap gap-2.5">
            <Pill variant="solid" onClick={q.toggle} disabled={!ready}>
              {playing ? "Pause" : "Play"}
            </Pill>
            <Pill variant="outline" onClick={() => q.skip(1)}>
              Next
              <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
            </Pill>
            <Pill
              variant="accent"
              aria-pressed={playFull}
              disabled={!playFull && !offersPlayFull(effective[index], cue !== null)}
              onClick={() => setPlayFull(!playFull)}
              title="Let this song play to its end"
            >
              Play full
            </Pill>
          </div>
        </section>

        <div className="mt-8 grid min-w-0 content-start gap-3 lg:col-start-2 lg:row-start-1 lg:mt-5">
          {([0, 1] as const).map((id) => {
            if (id === 1 && decks.mode === "single") return null;
            const onAir = id === decks.live;
            return (
              <Deck
                key={id}
                hostRef={decks.hosts[id]}
                // Same cell column, the rows decide who is on top. Nothing else moves.
                className={`col-start-1 w-60 max-w-full lg:w-full ${onAir ? "row-start-1" : "row-start-2"}`}
                innerClassName={`overflow-hidden rounded-sm border-2 transition-colors duration-200 ${
                  onAir ? "border-accent" : "border-line"
                }`}
                flush
                header={
                  <p className="cap mb-2 flex gap-2 overflow-hidden">
                    <span className="shrink-0">{onAir ? "On air" : "Up next"}</span>
                    {!onAir && decks.next && (
                      <span className="min-w-0 truncate font-sans normal-case tracking-normal text-fg-2">
                        {displayTitle(decks.next)}
                      </span>
                    )}
                  </p>
                }
              />
            );
          })}
          <p className={`mt-1 text-xs text-fg-3 ${decks.mode === "single" ? "row-start-2" : "row-start-3"}`}>
            Plays through YouTube. With YouTube Premium there are no ads.
          </p>
        </div>

        <section aria-label={`${name} setlist`} className="mt-10 min-w-0 lg:col-span-2 lg:row-start-2">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="cap">Setlist · {songCount(tracks.length)}</h3>
            {minutes !== null && <span className="cap">{minutes} min with hooks</span>}
          </div>
          <ol className="mt-2">
            {tracks.map((t, i) => (
              <SetRow
                key={`${t.yt}-${i}`}
                index={i}
                id={t.yt}
                title={displayTitle(t)}
                artist={displayArtist(t)}
                tag={inTag(i === index && playFull ? {} : (effective[i] ?? t), hook)}
                current={i === index}
                onPick={q.pick}
              />
            ))}
          </ol>
        </section>

        {editor && <div className="mt-10 min-w-0 lg:col-span-2">{editor}</div>}
      </main>
    </div>
  );
}
