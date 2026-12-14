"use client";

/** A track's cover: its YouTube thumbnail, centre-cropped to a square.
 *
 *  Hotlinked from i.ytimg.com (the same place the Media Session artwork comes
 *  from), never stored. `mqdefault` is the clean 16:9 one: `hqdefault` is 4:3
 *  with letterbox bars baked in, and a square crop would keep the bars. If it is
 *  missing, `hqdefault` stands in; if that fails too, the well behind it shows.
 *  Decorative (the title is right beside it), so `alt` is empty. */
export function Cover({
  id,
  className = "",
  eager = false,
}: {
  id: string;
  /** Size, e.g. `size-10`. The radius, edge and fill are the cover's own. */
  className?: string;
  /** The current track's cover loads at once; rows in a long queue load lazily. */
  eager?: boolean;
}) {
  return (
    <span className={`relative block shrink-0 overflow-hidden rounded-control border border-hairline bg-well ${className}`}>
      {/* ponytail: plain <img>, same reason as Art.tsx: i.ytimg.com is already the right size. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={id}
        src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`}
        alt=""
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
        onError={(e) => {
          const img = e.currentTarget;
          if (img.dataset.fallback) img.style.visibility = "hidden";
          else {
            img.dataset.fallback = "1";
            img.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
          }
        }}
        className="size-full object-cover"
      />
    </span>
  );
}
