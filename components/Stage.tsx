"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { QUEUE, SPOTIFY } from "@/lib/queue";
import { useQueue } from "@/lib/useQueue";
import { PlayerShell } from "./PlayerShell";

/** The home page: the screen is the player. The rotation plays in the shell
 *  (see PlayerShell); this file owns the queue hook, the clock and the links. */
export function Stage() {
  const queue = useQueue(QUEUE);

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
    <PlayerShell
      queue={queue}
      tracks={QUEUE}
      links={[
        { href: "/global", label: "Global", hideOnMobile: true },
        { href: "/curated", label: "Curated" },
        { href: "/playlists", label: "Playlists" },
        { href: "/forecast", label: "Forecast", hideOnMobile: true },
        {
          href: `https://open.spotify.com/playlist/${SPOTIFY.id}`,
          label: "Spotify",
          external: true,
          hideOnMobile: true,
        },
        { href: "https://scenestudio.corsw.com", label: "Scene", external: true, hideOnMobile: true },
      ]}
      meta={clock ? <span className="num text-caption text-ink-3 max-lg:hidden">{clock}</span> : null}
      railTitle={`${QUEUE.length} in rotation`}
      footer={
        <>
          <Link href="/global" className="navlink">
            Global
          </Link>
          <Link href="/forecast" className="navlink">
            Forecast
            <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
          </Link>
          <a href="https://scenestudio.corsw.com" className="navlink">
            Scene
          </a>
        </>
      }
    />
  );
}
