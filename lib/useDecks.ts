"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { RefObject } from "react";
import { DeckEngine, isIosLike } from "./deckEngine";
import type { DeckPlayer, EngineView, Mode, QueueState } from "./deckEngine";

// ponytail: hand-rolled minimal types instead of the @types/youtube dependency.
// A real YT.Player already satisfies the engine's DeckPlayer.
type YTEvent = { data: number };

type YTNamespace = {
  Player: new (
    el: HTMLElement,
    options: {
      host?: string;
      playerVars: Record<string, string | number>;
      events: {
        onReady(): void;
        onStateChange(e: YTEvent): void;
        onError(e: YTEvent): void;
      };
    },
  ) => DeckPlayer;
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;

/** Load the IFrame API once per document, no matter how many mounts ask. */
function loadApi(): Promise<YTNamespace> {
  apiPromise ??= new Promise<YTNamespace>((resolve) => {
    if (window.YT?.Player) {
      resolve(window.YT);
      return;
    }
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(script);
  });
  return apiPromise;
}

type Options = {
  /** The engine moved to this track by itself (a handoff, or a track ended). */
  onAdvance: (index: number) => void;
  /** "That one won't embed. Skipping." */
  onNotice: (message: string) => void;
  /** The live deck started playing, however that came about. */
  onStarted: () => void;
};

const noSubscribe = () => () => {};

/** The two YouTube players and the engine that runs them, as React sees it.
 *  Everything the pages used to get from `useYouTube` is still here
 *  (`ready`, `playing`, `elapsed`, `duration`, `play`, `pause`, `seek`, `now`),
 *  now read off whichever deck is live, plus two host refs and the view the
 *  `Decks` component needs. */
export function useDecks({ onAdvance, onNotice, onStarted }: Options) {
  const hostA = useRef<HTMLDivElement>(null);
  const hostB = useRef<HTMLDivElement>(null);
  const engineRef = useRef<DeckEngine | null>(null);

  // iPhone and iPad cannot crossfade (the IFrame setVolume is ignored there).
  // The server and the first client render say "fade" and agree; a phone then
  // switches to one tile before the second player was ever built.
  const mode: Mode = useSyncExternalStore(
    noSubscribe,
    () => (isIosLike() ? "single" : "fade"),
    () => "fade",
  );

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [view, setView] = useState<EngineView>({ live: 0, next: null, status: ["empty", "empty"] });

  // Callbacks live in a ref so the engine is built exactly once and never reads
  // a stale closure over the current queue.
  const handlers = useRef({ onAdvance, onNotice, onStarted });
  useEffect(() => {
    handlers.current = { onAdvance, onNotice, onStarted };
  });

  useEffect(() => {
    let cancelled = false;
    let engine: DeckEngine | null = null;
    loadApi().then((YT) => {
      const hosts = [hostA.current, hostB.current];
      if (cancelled || !hosts[0] || engineRef.current) return;
      engine = new DeckEngine({
        mode: isIosLike() ? "single" : "fade",
        factory: (id, ev) =>
          new YT.Player(hosts[id]!, {
            host: "https://www.youtube-nocookie.com",
            // controls and keyboard stay ON, on both decks. RMF forbids modifying
            // player functionality beyond the documented API, and stripping the
            // controls off a visible player is exactly what that is aimed at.
            playerVars: { playsinline: 1, rel: 0, origin: window.location.origin },
            events: {
              onReady: ev.onReady,
              onStateChange: (e) => ev.onState(e.data),
              onError: (e) => ev.onError(e.data),
            },
          }),
        on: {
          advance: (i) => handlers.current.onAdvance(i),
          notice: (m) => handlers.current.onNotice(m),
          ready: () => setReady(true),
          playing: (p) => {
            setPlaying(p);
            // A press on the iframe's own play button counts as starting too.
            if (p) handlers.current.onStarted();
          },
          tick: (e, d) => {
            setElapsed(e);
            setDuration(d);
          },
          view: setView,
        },
      });
      engineRef.current = engine;
      engine.start();
    });
    return () => {
      cancelled = true;
      engine?.destroy();
      engineRef.current = null;
    };
  }, []);

  const sync = useCallback((state: QueueState, autoplay: boolean) => engineRef.current?.sync(state, autoplay), []);
  const play = useCallback(() => engineRef.current?.play(), []);
  const pause = useCallback(() => engineRef.current?.pause(), []);
  const seek = useCallback((seconds: number) => {
    engineRef.current?.seek(seconds);
    setElapsed(seconds);
  }, []);
  // The playhead of the live deck, live, for the hook editor. The engine knows
  // whether its players can answer yet.
  const now = useCallback(() => engineRef.current?.now() ?? 0, []);

  const hosts: [RefObject<HTMLDivElement | null>, RefObject<HTMLDivElement | null>] = [hostA, hostB];

  return { hosts, mode, view, ready, playing, elapsed, duration, sync, play, pause, seek, now };
}
