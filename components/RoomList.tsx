"use client";

import type { ReactNode } from "react";
import type { RoomId, RoomView } from "@/lib/rooms";
import { PasteCard } from "./PasteCard";
import { RoomCard } from "./RoomCard";

/** The rooms as a radio group (single select), then the dashed "Paste a link"
 *  card, which is an action and not a room.
 *
 *  `preview` is the preview panel. Under 1024px it opens right under the
 *  selected card (this component renders it there, hidden from 1024px up);
 *  from 1024px the screen shows its own copy in the right column. Every grid
 *  track is `minmax(0, 1fr)`: a row of truncated text has a huge min-content
 *  width, and without that the column would grow past the screen. */
export function RoomList({
  rooms,
  selected,
  onSelect,
  preview,
}: {
  rooms: RoomView[];
  selected: RoomId;
  onSelect: (id: RoomId) => void;
  preview: ReactNode;
}) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2">
      <div role="radiogroup" aria-label="Rooms" className="grid grid-cols-[minmax(0,1fr)] gap-2">
        {rooms.map((room) => (
          <div key={room.id} className="grid grid-cols-[minmax(0,1fr)] gap-2">
            <RoomCard room={room} selected={room.id === selected} onSelect={() => onSelect(room.id)} />
            {room.id === selected && <div className="min-w-0 lg:hidden">{preview}</div>}
          </div>
        ))}
      </div>
      <PasteCard />
    </div>
  );
}
