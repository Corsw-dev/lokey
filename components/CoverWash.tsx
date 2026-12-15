"use client";

/** The faded cover behind the title: the current song's thumbnail, blurred, at
 *  about 20% opacity, masked into the top-left corner (`.cover-wash` in
 *  globals.css). Decorative, so aria-hidden and an empty alt.
 *
 *  It sits BEHIND everything (`-z-10` inside the screen's stacking context) and
 *  on a phone it is the only thing under the tiles: nothing is ever drawn over
 *  a YouTube player. Hotlinked from i.ytimg.com, never stored. `maxresdefault`
 *  is the sharp one; older uploads have none, so `hqdefault` stands in. */
export function CoverWash({ videoId }: { videoId: string }) {
  return (
    <div
      aria-hidden="true"
      className="cover-wash pointer-events-none absolute left-0 top-0 -z-10 h-[46%] w-full lg:w-[64%]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={videoId}
        src={`https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`}
        alt=""
        decoding="async"
        draggable={false}
        onError={(e) => {
          const img = e.currentTarget;
          if (img.dataset.fallback) img.style.visibility = "hidden";
          else {
            img.dataset.fallback = "1";
            img.src = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
          }
        }}
        className="size-full scale-110 object-cover opacity-20 blur-2xl"
      />
    </div>
  );
}
