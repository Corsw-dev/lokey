"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleAlert, ChevronDown, X } from "lucide-react";
import { plainError } from "./States";
import { Switch } from "./Switch";
import { TITLE_MAX, TRACKS_MAX, withCue, type StoredTrack } from "@/lib/playlists";
import { tracksFromLink } from "@/lib/addTracks";
import { useSavedPlaylists } from "@/lib/savedPlaylists";
import { HookEditor } from "./HookEditor";

type Props = { code: string; title: string; tracks: StoredTrack[]; listed: boolean };

/** Renders only for whoever holds the edit token for this playlist — which is
 *  to say, only in the browser that created it. Everyone else, including anyone
 *  with the share code, sees nothing at all.
 *
 *  The token is sent in a header rather than the url: query strings leak into
 *  `Referer`, server logs and analytics, and a capability that leaks is a
 *  capability you have given away. */
export function PlaylistEditor({
  code,
  title: initialTitle,
  tracks: initialTracks,
  listed: initialListed,
}: Props) {
  const saved = useSavedPlaylists();
  const token = saved.find((p) => p.code === code)?.editToken;

  const router = useRouter();
  const [tracks, setTracks] = useState(initialTracks);
  const [title, setTitle] = useState(initialTitle);
  const [listed, setListed] = useState(initialListed);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  if (!token) return null;

  const dirty =
    title !== initialTitle ||
    listed !== initialListed ||
    JSON.stringify(tracks) !== JSON.stringify(initialTracks);

  async function add() {
    setNote(null);
    setBusy(true);
    try {
      const { tracks: found } = await tracksFromLink(url);
      const room = TRACKS_MAX - tracks.length;
      if (room <= 0) throw new Error(`${TRACKS_MAX} tracks is the limit.`);
      if (found.length > room) setNote(`Only the first ${room} fit.`);
      setTracks((t) => [...t, ...found.slice(0, room)]);
      setUrl("");
    } catch (e) {
      setNote(plainError(e, "Could not add that."));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setNote(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/playlists/${code}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", "x-edit-token": token! },
        body: JSON.stringify({ title, tracks, public: listed }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Save failed.");
      setNote("Saved.");
      router.refresh();
    } catch (e) {
      setNote(plainError(e, "Couldn't save that."));
    } finally {
      setBusy(false);
    }
  }

  const isSaved = note === "Saved.";

  return (
    <details className="group mt-4 border-t border-hairline">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-label text-ink-2 hover:text-ink-1 [&::-webkit-details-marker]:hidden">
        <span>Edit · yours</span>
        <ChevronDown
          size={16}
          strokeWidth={1.75}
          aria-hidden="true"
          className="transition-transform group-open:rotate-180"
        />
      </summary>

      <div className="mt-2 flex gap-2">
        <input
          className="field"
          aria-label="Add a YouTube or Spotify link"
          placeholder="Add a YouTube or Spotify link"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void add();
            }
          }}
        />
        <button
          type="button"
          onClick={() => void add()}
          disabled={busy || !url}
          aria-busy={busy}
          className="btn btn-secondary shrink-0"
        >
          Add
        </button>
      </div>

      <input
        className="field mt-2"
        aria-label="Playlist name"
        value={title}
        maxLength={TITLE_MAX}
        onChange={(e) => setTitle(e.target.value)}
      />

      <Switch checked={listed} onChange={setListed} label="Show in Global" help="Anyone browsing Lokey can find it." />

      <ol className="mt-1 border-b border-hairline">
        {tracks.map((t, i) => (
          <li key={`${t.v}-${i}`} className="flex flex-wrap items-center gap-3 border-t border-hairline py-1.5">
            <span className="num w-6 shrink-0 text-right text-caption text-ink-3">
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="min-w-0 flex-1 truncate text-body-sm text-ink-1">{t.t}</span>
            <button
              type="button"
              onClick={() => setTracks((list) => list.filter((_, j) => j !== i))}
              aria-label={`Remove ${t.t}`}
              className="btn btn-ghost btn-sm btn-icon shrink-0"
            >
              <X size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <HookEditor
              track={t}
              onChange={(cue) => setTracks((list) => list.map((x, j) => (j === i ? withCue(x, cue) : x)))}
            />
          </li>
        ))}
      </ol>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        {/* Secondary: this page's one primary is Play. */}
        <button
          type="button"
          onClick={() => void save()}
          disabled={busy || !dirty || tracks.length === 0 || !title.trim()}
          aria-busy={busy}
          className="btn btn-secondary"
        >
          Save changes
        </button>
        <span
          role="status"
          aria-live="polite"
          className={`flex items-center gap-1.5 text-caption ${isSaved ? "text-secondary-strong" : "text-danger"}`}
        >
          {note &&
            (isSaved ? (
              <Check size={14} strokeWidth={2} aria-hidden="true" />
            ) : (
              <CircleAlert size={14} strokeWidth={1.75} aria-hidden="true" />
            ))}
          {note}
        </span>
      </div>
    </details>
  );
}
