"use client";

import { useState } from "react";
import { FORECAST } from "@/lib/forecast";
import { BACKDROPS, SCRIMS, backdropFor } from "@/lib/backdrops";
import { useQueue } from "@/lib/useQueue";
import { useIdle } from "@/lib/useIdle";
import { displayArtist, displayTitle, fmt } from "@/lib/player";
import { Backdrop } from "./Backdrop";
import { Decks } from "./Decks";
import { Pill } from "./Pill";
import { TopBar } from "./TopBar";
import { Seek, Controls } from "./Transport";

/** Forecast: pick the weather, it gets scored in lofi. Its scenery (the
 *  gradients and the footage) is the one place Lokey has colour besides the
 *  accent, and it keeps its own layout: only the header and the buttons are the
 *  new kit (`TopBar`, `Pill`, `Decks` with its accent edge). */
export function Forecast() {
  const [roomIndex, setRoomIndex] = useState(0);
  const room = FORECAST[roomIndex];

  const { decks, ready, playing, elapsed, duration, index, track, notice, skip, toggle, seek } =
    useQueue(room.tracks);

  // Chrome gets out of the way once it's playing and you've stopped touching
  // anything. The player itself is deliberately NOT part of this: fading it out
  // would make it "a player not displayed in the screen the user is viewing",
  // which is the exact thing the policy forbids.
  const idle = useIdle(4000);
  const hidden = idle && playing;
  const chrome = `transition-opacity duration-1000 ${hidden ? "pointer-events-none opacity-0" : "opacity-100"}`;

  return (
    <div className="text-fg">
      <Backdrop
        id={room.id}
        sources={backdropFor(BACKDROPS[room.id] ?? [], index)}
        scrim={SCRIMS[room.id] ?? "from-ink/40 via-transparent to-ink/75"}
      />

      <div className="flex min-h-dvh flex-col">
        <div className={chrome}>
          <TopBar links={[{ href: "/", label: "Rooms" }]} />
        </div>

        <main id="main" className="frame flex flex-1 flex-col justify-center py-6">
          <div className="mx-auto w-full max-w-2xl">
            <div className={`${chrome} mb-4`}>
              <p className="kicker">Forecast</p>
              <h1 className="display mt-2 text-set">{room.name}</h1>
            </div>

            <Decks decks={decks} />

            <div className={`${chrome} mt-6`}>
              <div role="group" aria-label="Weather" className="flex flex-wrap gap-2">
                {FORECAST.map((r, i) => (
                  <Pill key={r.id} variant="outline" aria-pressed={i === roomIndex} onClick={() => setRoomIndex(i)}>
                    {r.name}
                  </Pill>
                ))}
              </div>

              <div className="mt-5 flex items-end justify-between gap-4">
                <div className="min-w-0">
                  <p className="display truncate text-card-name">{displayTitle(track)}</p>
                  <p className="truncate text-sm text-fg-2">{displayArtist(track)}</p>
                </div>
                <span className="display shrink-0 text-time text-fg-2">
                  {fmt(elapsed)} / {duration ? fmt(duration) : "–:––"}
                </span>
              </div>

              <div className="mt-2">
                <Seek id="seek-forecast" elapsed={elapsed} duration={duration} onSeek={seek} />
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
          </div>
        </main>

        <p role="status" aria-live="polite" className="min-h-5 text-center text-sm text-fg-2">
          {notice}
        </p>

        <footer className={`${chrome} frame flex min-h-12 items-center justify-between gap-4 text-sm text-fg-2`}>
          <span>{room.tagline}</span>
          <a href="https://scenestudio.corsw.com" className="inline-flex min-h-11 items-center hover:text-fg">
            Scene
          </a>
        </footer>
      </div>
    </div>
  );
}
