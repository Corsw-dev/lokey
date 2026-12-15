"use client";

/** A song's thumbnail: its YouTube picture, centre-cropped to whatever box
 *  `className` makes (size, radius, edge).
 *
 *  Hotlinked from i.ytimg.com (the same place the Media Session artwork comes
 *  from), never stored. `mqdefault` is the clean 16:9 one: `hqdefault` is 4:3
 *  with letterbox bars baked in, and a square crop would keep the bars. If it is
 *  missing, `hqdefault` stands in; if that fails too the box shows its fill.
 *  Decorative (the title is always beside it), so `alt` is empty. */
export function Thumb({
  id,
  className = "",
  eager = false,
}: {
  id: string;
  /** Size and shape, e.g. `size-10 rounded-sm`. */
  className?: string;
  /** The current song's thumbnail loads at once; the rest load lazily. */
  eager?: boolean;
}) {
  return (
    // ponytail: plain <img>; i.ytimg.com already serves the right size, and
    // next/image would only buy a remotePatterns entry.
    // eslint-disable-next-line @next/next/no-img-element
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
      className={`block shrink-0 bg-line-soft object-cover ${className}`}
    />
  );
}
