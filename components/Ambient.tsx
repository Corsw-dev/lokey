"use client";

import { useEffect, useState } from "react";

type Layer = { id: string; shown: boolean };

/** The ambient wash: a still, heavily blurred copy of the current track's own
 *  thumbnail, behind the player, filling the stage cell that the contain-fit
 *  player leaves bare above and below.
 *
 *  Static: the blur is a filter on a picture that never moves, there is no
 *  blur animation, and the player itself has no glow. It is BEHIND the player
 *  (a sibling in the same grid cell, earlier in the markup, under the player's
 *  z-110), never over it. It fades into the canvas at its edges with a mask, and
 *  is quieter in Day. When the track changes the new one fades in over the old
 *  (opacity only, 320ms), then the old layer is dropped.
 *
 *  Hotlinked from i.ytimg.com, never stored; if the picture does not load the
 *  canvas simply shows. Desktop only: on a phone the video fills its width and
 *  there is nothing to wash. */
export function Ambient({ id }: { id: string }) {
  const [layers, setLayers] = useState<Layer[]>([{ id, shown: false }]);

  // A new track is a new layer on top, in the same render (no flash of the old
  // one), starting transparent.
  const top = layers[layers.length - 1];
  if (top.id !== id) setLayers([...layers.slice(-1), { id, shown: false }]);

  // After the new layer has painted at opacity 0, fade it in; once the fade is
  // over, drop whatever is underneath.
  useEffect(() => {
    const raf = requestAnimationFrame(() =>
      setLayers((ls) => ls.map((l, i) => (i === ls.length - 1 ? { ...l, shown: true } : { ...l, shown: false }))),
    );
    const done = setTimeout(() => setLayers((ls) => ls.slice(-1)), 500);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(done);
    };
  }, [id]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative z-0 overflow-hidden max-lg:hidden lg:col-start-1 lg:row-start-1 [mask-image:radial-gradient(ellipse_90%_85%_at_50%_50%,black_40%,transparent_100%)]"
    >
      {layers.map((l) => (
        // ponytail: plain <img>; it is a blurred wash, there is nothing for next/image to optimise.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={l.id}
          src={`https://i.ytimg.com/vi/${l.id}/hqdefault.jpg`}
          alt=""
          loading="eager"
          decoding="async"
          draggable={false}
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
          className={`absolute inset-0 size-full scale-125 object-cover blur-3xl transition-opacity duration-320 ease-out ${
            l.shown ? "opacity-30 dark:opacity-45" : "opacity-0"
          }`}
        />
      ))}
    </div>
  );
}
