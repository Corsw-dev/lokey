"use client";

import { useState, useSyncExternalStore } from "react";
import { ArrowRight } from "lucide-react";
import { useSavedPlaylists } from "@/lib/savedPlaylists";
import { useYours } from "@/lib/useYours";
import { playTarget, previewFor, roomViews } from "@/lib/rooms";
import type { Facts, ListRoomData, RoomId } from "@/lib/rooms";
import { HookSwitch } from "./HookSwitch";
import { PillLink } from "./Pill";
import { PreviewPanel } from "./PreviewPanel";
import { RoomList } from "./RoomList";
import { TopBar } from "./TopBar";

const noop = () => () => {};

/** Screen one: "What are we playing?". Rooms on the left, how the highlighted
 *  one will look and play on the right (from 1024px; below that the preview
 *  opens under the selected card instead), and a footer with the Hooks switch
 *  and Play, which goes to the room's own page.
 *
 *  Slow R&B is selected on load. `curated` and `global` come from the server
 *  page (null when it could not say); Yours is read from localStorage and its
 *  covers fetched lazily. No error text anywhere: a room that cannot say more
 *  shows its name and a plain line. The list itself is `RoomList`. */
export function PickScreen({ curated, global }: { curated: ListRoomData | null; global: ListRoomData | null }) {
  const saved = useSavedPlaylists();
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const yours = useYours(saved);
  const [selected, setSelected] = useState<RoomId>("slow-rnb");

  const facts: Facts = { curated, global, yours: { count: saved.length, ...yours }, hydrated };
  const rooms = roomViews(facts);
  const preview = previewFor(selected, facts);

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar step="1 / 2">
        <HookSwitch />
      </TopBar>

      <main id="main" className="frame flex-1 pb-8 pt-4">
        <h1 className="display text-balance text-page">What are we playing?</h1>
        <p className="mt-2 text-fg-2">Pick a room.</p>

        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_41%]">
          <RoomList
            rooms={rooms}
            selected={selected}
            onSelect={setSelected}
            preview={<PreviewPanel preview={preview} />}
          />

          <aside className="hidden min-w-0 lg:block">
            <PreviewPanel preview={preview} className="mt-2" />
          </aside>
        </div>
      </main>

      <div className="sticky bottom-0 z-20 border-t-2 border-line-soft bg-ink/95 backdrop-blur">
        <div className="frame flex items-center justify-between gap-4 py-3">
          <HookSwitch variant="toggle" />
          <PillLink href={playTarget(selected)} variant="solid" className="shrink-0">
            Play
            <ArrowRight size={20} strokeWidth={2} aria-hidden="true" />
          </PillLink>
        </div>
      </div>
    </div>
  );
}
