"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Track } from "./queue";
import { activeCue, displayArtist, displayTitle, hasCue, playWindow, step } from "./player";
import { useHook, setHook, readHook } from "./useHook";
import { setPlayhead } from "./playhead";
import { useDecks } from "./useDecks";
import { fetchAutoCue, fetchHeat } from "./autoCue";
import { AutoCueBook } from "./autoCues";
import { activeFull, applyPlayFull, startPlayFull, stopPlayFull } from "./playFull";
import type { PlayFull } from "./playFull";

/** Queue state, keyboard, Media Session, and dead-track recovery — everything
 *  every page shares. The markup is where the pages actually differ.
 *
 *  `autoPick` is opt-in. The set screen (`SetScreen`) always passes it, for the
 *  built-in room as for every playlist, so their singles get hooks; sets over 15
 *  minutes are never auto-cut, so the long sessions play whole. Forecast does
 *  not pass it. With it on
 *  (and hooks on), tracks that have no hand-set cue get one from `lib/autoCue.ts`:
 *  see `AutoCueBook` for what is asked and when an answer may be used. The same
 *  `autoPick` also fetches each song's replay `heat` (the set screen's bars), hooks
 *  on or off. */
export function useQueue(tracks: Track[], { autoPick = false }: { autoPick?: boolean } = {}) {
  const [index, setIndex] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  // Flips on first play, so moving through the queue keeps the music going.
  const started = useRef(false);

  const skip = useCallback(
    (dir: number) => setIndex((i) => step(i, tracks.length, dir)),
    [tracks.length],
  );

  // Two players now, run by lib/deckEngine.ts: it crossfades into the next
  // track on its own and tells us (`onAdvance`) which index it moved to. What the
  // page wants playing goes back to it through `sync` below.
  const yt = useDecks({
    onAdvance: setIndex,
    onNotice: setNotice,
    // Counts a press on the iframe's own play button too, not only ours.
    onStarted: () => {
      started.current = true;
    },
  });

  const { ready, playing, play, pause, now, sync } = yt;
  // The list can shrink under the index (an edit saved elsewhere); the reset
  // below catches up a render later, so this render must not read past the end.
  const track = tracks[index] ?? tracks[0];

  // Hooks: with the switch on, a track that has a cue plays only start..end.
  // The seek bar and Media Session then see that window, not the whole video —
  // `elapsed`, `duration` and `seek` below are hook-relative, so no page has to
  // know. A track without a cue (all of the curated QUEUE) comes through as is.
  const hook = useHook();

  // Auto-picked hooks. `cues` is the list with those cues folded in; the engine
  // gets it with the Play full change (`effective`), the window maths below get
  // what the page shows (`shown`). A hand-set cue is
  // never replaced, and a cue that arrives while its track is already playing is
  // held back (see AutoCueBook) so the song in your ears is not yanked.
  const [book] = useState(() => new AutoCueBook(fetchAutoCue, fetchHeat));
  const found = useSyncExternalStore(book.subscribe, book.snapshot, () => 0);
  const autoOn = autoPick && hook;

  // Play full: the current song without the end of its hook, for this play only.
  // It dies as soon as another track is current (adjusted during render, like the
  // list reset below, so there is no frame with the old request still applied).
  const [full, setFull] = useState<PlayFull | null>(null);
  const activeF = activeFull(full, index, tracks);
  if (full && !activeF) setFull(null);

  // The cues as they are (hand-set, auto-picked), before any Play full change.
  const cues = useMemo(
    () => book.effective(tracks, track.yt, autoOn),
    // `found` is what changes when an answer lands: it is not read, it is the trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [book, found, tracks, track.yt, autoOn],
  );
  // What the engine gets.
  const effective = useMemo(() => applyPlayFull(cues, index, activeF), [cues, index, activeF]);
  // What the page shows. Play full turned back off in single mode moves the start
  // to the playhead only so the reload does not replay the hook: the hook is still IN..OUT.
  const shown = activeF?.keepEnd ? cues : effective;
  // The replay heat of the current song, or null (then the strip is decorative).
  const heat = useMemo(
    () => book.heatFor(track.yt),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [book, found, track.yt],
  );
  const live = shown[index] ?? shown[0];
  useEffect(() => {
    book.start();
    return () => book.stop();
  }, [book]);
  useEffect(() => {
    // `autoOn` is still the server's `true` on the very first client render, so
    // the switch is read from storage here: hooks off must mean no requests.
    book.prefetch(tracks, index, autoPick && readHook(), now);
  }, [book, tracks, index, autoPick, hook, now]);
  useEffect(() => {
    // The bars do not depend on the hooks switch: ask whenever the page opted in.
    book.prefetchHeat(tracks, index, autoPick);
  }, [book, tracks, index, autoPick]);

  const win = playWindow(live, hook, yt.duration);
  const offset = win.cued ? win.start : 0;
  const span = Math.max(win.end - win.start, 0);
  const elapsed = win.cued ? Math.min(Math.max(yt.elapsed - offset, 0), span) : yt.elapsed;
  const duration = win.cued ? span : yt.duration;
  const { seek: seekVideo } = yt;
  const seek = useCallback((seconds: number) => seekVideo(seconds + offset), [seekVideo, offset]);
  const mode = yt.mode;
  // A Play full reload (single mode) keeps the play state: a paused song stays
  // paused. Read once by the sync below, in place of `started`.
  const keepPlaying = useRef<boolean | null>(null);
  const setPlayFull = useCallback(
    (on: boolean) => {
      keepPlaying.current = playing;
      if (on) return setFull(startPlayFull(tracks, index, mode, now()));
      const off = stopPlayFull(cues, index, mode, hook, now());
      // ponytail: a one-song list has no next, so "next" there falls back to the hook from IN.
      if (off === "next") skip(1);
      setFull(off === "next" ? null : off);
    },
    [tracks, cues, index, mode, hook, now, playing, skip],
  );
  // For the UI: the window that is playing, and whether a person or auto-pick set it.
  const cue = activeCue(live, hook, yt.duration, !hasCue(track));

  // A new list is a new queue. Adjusted during render rather than in an effect
  // so the first paint is already on track 0 — no flash of the old room's song.
  // Keyed on the video ids, not the array: saving an edit re-renders the page
  // with an equal-but-new array, and that must not throw you back to track 1.
  const ids = tracks.map((t) => t.yt).join();
  const [seenIds, setSeenIds] = useState(ids);
  if (seenIds !== ids) {
    setSeenIds(ids);
    setIndex(0);
  }

  // Tell the engine what is wanted. It works out for itself whether that is
  // nothing (it is already there), a crossfade (the next track), or a hard cut.
  useEffect(() => {
    sync({ tracks: effective, index, hook }, keepPlaying.current ?? started.current);
    keepPlaying.current = null;
  }, [sync, ready, effective, index, hook]);

  // Tells the hook editor which video this is and how to read its playhead.
  useEffect(() => {
    setPlayhead({ videoId: track.yt, now });
    return () => setPlayhead(null);
  }, [track.yt, now]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(id);
  }, [notice]);

  const toggle = useCallback(() => {
    started.current = true;
    if (playing) pause();
    else play();
  }, [playing, play, pause]);

  const pick = useCallback(
    (next: number) => {
      started.current = true;
      if (next === index) toggle();
      else setIndex(next);
    },
    [index, toggle],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if (e.key === " ") {
        e.preventDefault();
        toggle();
      } else if (e.key === "ArrowRight") skip(1);
      else if (e.key === "ArrowLeft") skip(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, skip]);

  // ─── Media Session ────────────────────────────────────────────────────────
  // Worth being straight about what this buys: it does NOT survive backgrounding
  // on mobile, because YouTube stops playback there regardless. It earns its
  // keep on desktop, where it makes the hardware media keys work, and in the
  // notification card while the tab is in front.
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: displayTitle(track),
      artist: displayArtist(track),
      album: "Lokey",
      artwork: [
        { src: `https://i.ytimg.com/vi/${track.yt}/maxresdefault.jpg`, sizes: "1280x720", type: "image/jpeg" },
        { src: `https://i.ytimg.com/vi/${track.yt}/hqdefault.jpg`, sizes: "480x360", type: "image/jpeg" },
      ],
    });
  }, [track]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => { started.current = true; play(); }],
      ["pause", () => pause()],
      ["previoustrack", () => skip(-1)],
      ["nexttrack", () => skip(1)],
      ["seekto", (d) => { if (d.seekTime != null) seek(d.seekTime); }],
    ];
    for (const [action, handler] of handlers) {
      // Older engines throw on actions they don't implement rather than ignoring.
      try { ms.setActionHandler(action, handler); } catch { /* unsupported action */ }
    }
    return () => {
      for (const [action] of handlers) {
        try { ms.setActionHandler(action, null); } catch { /* unsupported action */ }
      }
    };
  }, [play, pause, skip, seek]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.playbackState = playing ? "playing" : "paused";
  }, [playing]);

  useEffect(() => {
    if (!("mediaSession" in navigator) || !navigator.mediaSession.setPositionState) return;
    if (!Number.isFinite(duration) || duration <= 0) return;
    // Throws if position exceeds duration, which the 4Hz poll can briefly do.
    try {
      navigator.mediaSession.setPositionState({
        duration,
        position: Math.min(Math.max(elapsed, 0), duration),
        playbackRate: 1,
      });
    } catch { /* position raced past duration between polls */ }
  }, [elapsed, duration]);

  // What the Decks component draws: both players, which one is live, what is up next.
  const decks = { hosts: yt.hosts, mode: yt.mode, live: yt.view.live, next: tracks[yt.view.next ?? -1] ?? null };

  return {
    ...yt,
    decks,
    elapsed,
    duration,
    seek,
    index,
    track,
    notice,
    skip,
    toggle,
    pick,
    hook,
    setHook,
    hasCue: hasCue(live),
    /** The hook playing on the current track, or null: hooks off, no cue, or its
     *  end not known yet. `auto` is true when auto-pick found it, false when a
     *  person set it. Seconds in the video's own time. */
    cue,
    /** The list the engine is playing: hand-set cues, auto-picked cues folded in,
     *  and the Play full change (except the start moved by Play full off in
     *  single mode: the hook still shows its own IN). For the setlist's IN times. */
    effective: shown,
    /** The replay heat of the current track (up to 100 numbers 0..1), or null. */
    heat,
    /** Play full is on for the current track: it plays to its natural end. */
    playFull: activeF !== null && !activeF.keepEnd,
    /** Turn Play full on for the current track (true) or off (false). It resets
     *  by itself when the track changes. Nothing is stored, and it never starts
     *  or stops playback. Off in single mode past the hook's end goes to the next
     *  song; before it, the song resumes where it is with the end back. */
    setPlayFull,
    /** The live video in its own, absolute seconds. `elapsed` and `duration` above
     *  are hook-relative (they span only the hook while one plays); the strip
     *  shows the whole song, so it reads these. */
    video: { elapsed: yt.elapsed, duration: yt.duration, seek: seekVideo },
  };
}
