"use client";

import { ArrowRight, Check } from "lucide-react";
import type { CoverSpec, RoomView } from "@/lib/rooms";
import { Thumb } from "./Thumb";

/** The overlapped covers at the left of a card: song thumbnails, or (Forecast)
 *  swatches painted by the scenery CSS, so no colour lives in this file. With
 *  none yet (Yours before its fetches land) a single quiet square keeps the
 *  card's shape. Decorative: the name and count are right beside them. */
function Covers({ covers }: { covers: CoverSpec[] }) {
  const edge = "-ml-[11px] size-10 rounded-sm border-2 border-card first:ml-0";
  if (covers.length === 0) return <i aria-hidden="true" className="block size-10 shrink-0 rounded-sm bg-line-soft" />;
  return (
    <span aria-hidden="true" className="flex shrink-0">
      {covers.map((c) =>
        c.kind === "thumb" ? (
          <Thumb key={c.id} id={c.id} className={edge} />
        ) : (
          <i key={c.scenery} data-bg={c.scenery} className={`relative block shrink-0 overflow-hidden ${edge}`}>
            <i className="bg-base" />
          </i>
        ),
      )}
    </span>
  );
}

/** One room: covers, name in Anton, a quiet line of count or description, and a
 *  check when it is the selected one. A native radio inside a label, so the
 *  arrow keys move between rooms and Space selects, with nothing to wire. */
export function RoomCard({ room, selected, onSelect }: { room: RoomView; selected: boolean; onSelect: () => void }) {
  return (
    <label
      data-selected={selected ? "true" : undefined}
      className="card flex min-h-[62px] cursor-pointer items-center gap-3.5 py-2 pl-2.5 pr-3.5"
    >
      <input type="radio" name="room" value={room.id} checked={selected} onChange={onSelect} className="sr-only" />
      <Covers covers={room.covers} />
      <span className="min-w-0 flex-1">
        <span className="display block text-card-name">{room.name}</span>
        <span className="mt-1 block text-xs text-fg-3">{room.line}</span>
      </span>
      {selected ? (
        <Check size={22} strokeWidth={2.5} aria-hidden="true" className="shrink-0 text-accent" />
      ) : (
        <ArrowRight size={20} strokeWidth={2} aria-hidden="true" className="shrink-0 text-fg-3" />
      )}
    </label>
  );
}
