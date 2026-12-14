"use client";

import { useEffect, useRef } from "react";
import { seedFrom, waveAt } from "@/lib/wave";

/** The centre wave: a thin horizontal line that moves while a track plays.
 *
 *  DECORATIVE. The YouTube player is a cross-origin iframe, so this page cannot
 *  read the song's audio. The wave is driven only by `playing` and by a seed
 *  taken from the track, so every song looks different. It is not a visualiser,
 *  carries no data and is hidden from assistive tech.
 *
 *  Over the video (desktop) it is an overlay in front of the embedded player,
 *  which YouTube's Required Minimum Functionality discourages; the owner
 *  accepted that risk on 2026-12-14. It stays in the middle band, clear of the
 *  title bar and the controls, and takes no pointer events. See README
 *  "Playback compliance" and DESIGN.md §8.
 *
 *  Over the video it only exists while a track plays: paused, it fades out
 *  (opacity, by the caller's classes) and nothing is drawn at all, because a
 *  flat line across a paused picture reads as a glitch. Under reduced motion it
 *  stays off. Below `lg` it is a strip under the video, with no picture beneath
 *  it, so there it keeps a calm resting line when paused and under reduced
 *  motion.
 *
 *  Cost: 30fps cap, DPR capped at 2, and the loop stops when nothing is
 *  playing and when the tab is hidden. */

const FPS = 30;
const FRAME_MS = 1000 / FPS;
/** How long the height takes to ease toward its target, in seconds. */
const EASE_S = 0.35;
/** Reduced motion, in the strip: one still line at this fraction of full height. */
const STILL_AMP = 0.3;
/** Fraction of the canvas height a full-amplitude line may reach above or below centre. */
const REACH = 0.24;
/** Over the video the lines are a little translucent, so faces and text stay readable. */
const OVER_VIDEO = 0.82;
/** How long the canvas takes to fade out over the video (the caller's 300ms opacity transition). */
const FADE_S = 0.35;
/** From here up the wave is an overlay on the video; below it, a strip with nothing under it. */
const OVERLAY_QUERY = "(min-width: 1024px)";

type Colors = { ink: string; under: string; green: string; amber: string };

type Props = {
  playing: boolean;
  /** Anything stable per track (its video id). Same seed, same wave. */
  seed: string;
  /** 0 to 1, scales the height. Default 1. Reserved for data (a replay heatmap) to drive later. */
  intensity?: number;
  /** The current track has a hook window: one amber line joins the green one. */
  hook?: boolean;
  className?: string;
};

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(Math.max(n, 0), 1) : 1);

/** Layered lines: a soft ink line, a stronger ink line, the leading green line
 *  and, only when the track has a hook window, one amber line. Each has a dark
 *  under-stroke so it reads on any footage. */
function paint(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  seed: number,
  amp: number,
  c: Colors,
  hook: boolean,
  veil: number,
) {
  ctx.clearRect(0, 0, w, h);
  if (w <= 0 || h <= 0) return;
  const mid = h / 2;
  const reach = h * REACH;
  const step = Math.max(2, Math.round(w / 320));
  const lines = [
    { k: 0, color: c.ink, alpha: 0.4, gain: 0.7 },
    { k: 1, color: c.ink, alpha: 0.85, gain: 1 },
    { k: 2, color: c.green, alpha: 1, gain: 0.85 },
    ...(hook ? [{ k: 3, color: c.amber, alpha: 1, gain: 1.1 }] : []),
  ];

  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  for (const line of lines) {
    ctx.beginPath();
    for (let x = 0; x <= w + step; x += step) {
      const px = Math.min(x, w);
      const y = mid - waveAt(px / w, t + line.k * 1.9, seed + line.k * 3.1, amp * line.gain) * reach;
      if (x === 0) ctx.moveTo(px, y);
      else ctx.lineTo(px, y);
    }
    ctx.globalAlpha = 0.7 * veil;
    ctx.strokeStyle = c.under;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = line.alpha * veil;
    ctx.strokeStyle = line.color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function Wave({ playing, seed, intensity = 1, hook = false, className = "" }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ playing, seed: seedFrom(seed), intensity: clamp01(intensity), hook });
  const kick = useRef<() => void>(() => {});

  // The loop reads the latest props from a ref, so a new track or a pause does
  // not tear it down; it only nudges it awake.
  useEffect(() => {
    live.current = { playing, seed: seedFrom(seed), intensity: clamp01(intensity), hook };
    kick.current();
  }, [playing, seed, intensity, hook]);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;

    // The canvas carries `.dark`, so these are the Night tokens whatever the
    // page theme is: the wave sits on footage, not on the page.
    const style = getComputedStyle(el);
    const colors: Colors = {
      ink: style.getPropertyValue("--ink-1").trim(),
      under: style.getPropertyValue("--scrim").trim(),
      green: style.getPropertyValue("--secondary").trim(),
      amber: style.getPropertyValue("--accent").trim(),
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const overlay = window.matchMedia(OVERLAY_QUERY);
    let raf = 0;
    let last = 0;
    let t = 0;
    let amp = 0;
    /** Seconds since it was paused: over the video the canvas has faded out by
     *  FADE_S, and drawing on after that would be work nobody can see. */
    let pausedFor = 0;
    let w = 0;
    let h = 0;

    const draw = (a: number) =>
      paint(ctx, w, h, t, live.current.seed, a, colors, live.current.hook, overlay.matches ? OVER_VIDEO : 1);

    function size() {
      const box = el!.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = box.width;
      h = box.height;
      el!.width = Math.max(1, Math.round(w * dpr));
      el!.height = Math.max(1, Math.round(h * dpr));
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function frame(now: number) {
      raf = 0;
      if (now - last < FRAME_MS - 1) {
        raf = requestAnimationFrame(frame);
        return;
      }
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      t += dt;
      const target = live.current.playing ? live.current.intensity : 0;
      amp += (target - amp) * (1 - Math.exp(-dt / EASE_S));
      pausedFor = live.current.playing ? 0 : pausedFor + dt;

      if (!live.current.playing && (amp < 0.003 || (overlay.matches && pausedFor > FADE_S))) {
        amp = 0;
        rest();
        return; // settled, and the loop stops
      }
      draw(amp);
      raf = requestAnimationFrame(frame);
    }

    function rest() {
      // Not looping. Over the video: nothing at all while paused or under reduced
      // motion (the canvas is faded out, and there is nothing under it to read as
      // a glitch). In the strip: a calm resting line.
      const idle = !live.current.playing && (amp < 0.003 || (overlay.matches && pausedFor > FADE_S));
      if (overlay.matches && (reduced.matches || idle)) {
        ctx!.clearRect(0, 0, w, h);
        return;
      }
      draw(reduced.matches ? STILL_AMP : idle ? 0 : amp);
    }

    function start() {
      if (raf) return;
      if (reduced.matches || document.hidden || (!live.current.playing && amp < 0.003)) {
        rest();
        return;
      }
      last = 0;
      raf = requestAnimationFrame(frame);
    }

    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }

    const onVisibility = () => (document.hidden ? stop() : start());
    const onMotion = () => {
      stop();
      start();
    };
    const onLayout = () => rest();
    const resize = new ResizeObserver(() => {
      size();
      if (!raf) rest();
    });

    size();
    resize.observe(el);
    document.addEventListener("visibilitychange", onVisibility);
    reduced.addEventListener("change", onMotion);
    overlay.addEventListener("change", onLayout);
    kick.current = start;
    start();

    return () => {
      stop();
      resize.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      reduced.removeEventListener("change", onMotion);
      overlay.removeEventListener("change", onLayout);
      kick.current = () => {};
    };
  }, []);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      data-wave
      data-playing={playing}
      className={`dark pointer-events-none block w-full ${className}`}
    />
  );
}
