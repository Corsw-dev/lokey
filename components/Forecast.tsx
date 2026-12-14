"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { FORECAST } from "@/lib/forecast";
import { BACKDROPS, SCRIMS, backdropFor } from "@/lib/backdrops";
import { useQueue } from "@/lib/useQueue";
import { useIdle } from "@/lib/useIdle";
import { displayArtist, displayTitle } from "@/lib/player";
import { Backdrop } from "./Backdrop";
import { Mark } from "./Mark";
import { NowPlaying } from "./NowPlaying";
import { YouTubePlayer } from "./YouTubePlayer";
import { Seek, Controls } from "./Transport";

export function Forecast() {
  const [roomIndex, setRoomIndex] = useState(0);
  const room = FORECAST[roomIndex];

  const { hostRef, ready, playing, elapsed, duration, index, track, notice, skip, toggle, seek } =
    useQueue(room.tracks);

  // Chrome gets out of the way once it's playing and you've stopped touching
  // anything. The player itself is deliberately NOT part of this: fading it out
  // would make it "a player not displayed in the screen the user is viewing",
  // which is the exact thing the policy forbids.
  const idle = useIdle(4000);
  const hidden = idle && playing;
  const chrome = `transition-opacity duration-1000 ${hidden ? "pointer-events-none opacity-0" : "opacity-100"}`;

  return (
    // Forecast is always Night: its text sits on footage, so it does not follow
    // the System / Night / Day setting. `dark` re-points every token below.
    <div className="dark text-ink-1">
      <Backdrop
        id={room.id}
        sources={backdropFor(BACKDROPS[room.id] ?? [], index)}
        scrim={SCRIMS[room.id] ?? "from-canvas/40 via-transparent to-canvas/75"}
      />

      <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-4 py-4 sm:px-6">
        <header className={`${chrome} flex h-12 items-center justify-between gap-4`}>
          <span className="flex items-center gap-2">
            <Mark className="h-[18px] w-auto" />
            <span className="text-heading">Forecast</span>
          </span>
          <Link href="/" className="navlink">
            <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
            Lokey
          </Link>
        </header>

        <main id="main" className="flex flex-1 flex-col justify-center py-8">
          <h1 className={`${chrome} mb-4 text-title`}>{room.name}</h1>

          <YouTubePlayer hostRef={hostRef} />

          <div className={`${chrome} mt-6`}>
            {/* Four weather rooms: too many for a segmented control, so chips. */}
            <div role="group" aria-label="Weather" className="flex flex-wrap gap-2">
              {FORECAST.map((r, i) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRoomIndex(i)}
                  aria-pressed={i === roomIndex}
                  className="chip"
                >
                  {i === roomIndex && <Check size={16} strokeWidth={1.75} aria-hidden="true" />}
                  {r.name}
                </button>
              ))}
            </div>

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
              <Seek id="seek-forecast" elapsed={elapsed} duration={duration} onSeek={seek} times={false} />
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
          </div>
        </main>

        <p role="status" aria-live="polite" className="min-h-5 text-center text-body-sm text-ink-2">
          {notice}
        </p>

        <footer className={`${chrome} flex min-h-12 items-center justify-between gap-4 text-body-sm text-ink-2`}>
          <span>{room.tagline}</span>
          <a href="https://scenestudio.corsw.com" className="navlink">
            Scene
          </a>
        </footer>
      </div>
    </div>
  );
}
