"use client";

import { Thumb } from "./Thumb";

type Props = {
  /** Position in the setlist, from 0. */
  index: number;
  /** The video id: its thumbnail is the cover on the current row. */
  id: string;
  title: string;
  artist: string;
  /** "IN 1:12" or "FULL" (see `inTag`). */
  tag: string;
  current: boolean;
  /** The whole row is the button. The current row toggles play and pause. */
  onPick: (index: number) => void;
};

/** One row of the setlist: index, title with the artist quietly after it, and
 *  where the hook comes in. The current row is a card: accent edge and wash,
 *  with the song's cover. */
export function SetRow({ index, id, title, artist, tag, current, onPick }: Props) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onPick(index)}
        aria-current={current ? "true" : undefined}
        data-current={current ? "true" : undefined}
        className={`flex min-h-14 w-full items-center gap-3.5 px-3 py-2 text-left sm:gap-4 ${
          current ? "card my-1 py-1.5 pl-2 pr-3.5" : "border-b-2 border-line-soft"
        }`}
      >
        <span className={`display w-6 shrink-0 text-time ${current ? "text-accent" : "text-fg-3"}`}>
          {String(index + 1).padStart(2, "0")}
        </span>
        {current && <Thumb id={id} eager className="size-[38px] rounded-sm" />}
        <span className="min-w-0 flex-1 truncate text-sm text-fg">
          {title}
          <em className="ml-2 not-italic text-fg-3">{artist}</em>
        </span>
        <span className="display shrink-0 text-time text-fg-3">{tag}</span>
      </button>
    </li>
  );
}
