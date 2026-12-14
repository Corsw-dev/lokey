"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { QUEUE, SPOTIFY } from "@/lib/queue";
import { useQueue } from "@/lib/useQueue";
import { displayArtist, displayTitle } from "@/lib/player";
import { NowPlaying } from "./NowPlaying";
import { SiteFooter, SiteHeader, pageFrame } from "./SiteChrome";
import { YouTubePlayer } from "./YouTubePlayer";
import { Seek, Controls } from "./Transport";

export function Stage() {
  const { hostRef, ready, playing, elapsed, duration, track, notice, skip, toggle, seek } =
    useQueue(QUEUE);

  // Client-side only: the server has no idea what time it is where you are,
  // and guessing is a hydration mismatch.
  const [clock, setClock] = useState("");
  useEffect(() => {
    const tick = () =>
      setClock(
        new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase(),
      );
    tick();
    const id = setInterval(tick, 20_000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader
        links={[
          { href: "/curated", label: "Curated" },
          { href: "/playlists", label: "Playlists" },
          {
            href: `https://open.spotify.com/playlist/${SPOTIFY.id}`,
            label: "Spotify",
            external: true,
            hideOnMobile: true,
          },
        ]}
      />

      <main id="main" className={`${pageFrame("wide")} flex flex-1 flex-col gap-8 py-8 sm:py-12`}>
        <section className="rise">
          <p className="num text-caption text-ink-3">
            {[clock, `${QUEUE.length} in rotation`].filter(Boolean).join(" · ")}
          </p>
          <h1 className="bc-hero mt-3 text-ink-1">Slow R&amp;B, sessions &amp; sets</h1>
        </section>

        {/* The player is visible and stays visible — see YouTubePlayer for why. */}
        <section
          aria-label="Player"
          className="rise overflow-hidden rounded-card border border-hairline bg-surface shadow-1 sm:grid sm:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]"
          style={{ animationDelay: "80ms" }}
        >
          <YouTubePlayer hostRef={hostRef} flush />

          <div className="flex min-w-0 flex-col justify-between gap-4 p-4 sm:p-5">
            <NowPlaying
              title={displayTitle(track)}
              artist={displayArtist(track)}
              elapsed={elapsed}
              duration={duration}
              playing={playing}
            />
            <Seek id="seek-room" elapsed={elapsed} duration={duration} onSeek={seek} times={false} />
            <Controls
              playing={playing}
              ready={ready}
              onPrev={() => skip(-1)}
              onNext={() => skip(1)}
              onToggle={toggle}
            />
          </div>
        </section>

        <p role="status" aria-live="polite" className="min-h-5 text-body-sm text-ink-2">
          {notice}
        </p>
      </main>

      <SiteFooter>
        <Link href="/forecast" className="navlink">
          Forecast
          <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
        </Link>
        <a href="https://scenestudio.corsw.com" className="navlink">
          Scene
        </a>
      </SiteFooter>
    </div>
  );
}
