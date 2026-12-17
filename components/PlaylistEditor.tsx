"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleAlert, ChevronDown, X } from "lucide-react";
import { plainError } from "./States";
import { Switch } from "./Switch";
import { IconButton } from "./IconButton";
import { Pill } from "./Pill";
import { TITLE_MAX, TRACKS_MAX, withCue, type StoredTrack } from "@/lib/playlists";
import { tracksFromLink } from "@/lib/addTracks";
import { useSavedPlaylists } from "@/lib/savedPlaylists";
import { HookEditor } from "./HookEditor";

type Props = { code: string; title: string; tracks: StoredTrack[]; listed: boolean };

/** Renders only for whoever holds the edit token for this playlist — which is
 *  to say, only in the browser that created it. Everyone else, including anyone
 *  with the share code, sees nothing at all. It sits below the set.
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
    <details className="group card p-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden">
        <span className="cap">Edit · yours</span>
        <ChevronDown size={18} strokeWidth={2} aria-hidden="true" className="text-fg-2 transition-transform group-open:rotate-180" />
      </summary>

      <div className="mt-3 flex gap-2">
        <input
          className="input"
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
        <Pill variant="outline" onClick={() => void add()} disabled={busy || !url} aria-busy={busy} className="shrink-0">
          Add
        </Pill>
      </div>

      <input
        className="input mt-2"
        aria-label="Playlist name"
        value={title}
        maxLength={TITLE_MAX}
        onChange={(e) => setTitle(e.target.value)}
      />

      <Switch checked={listed} onChange={setListed} label="Show in Global" help="Anyone browsing Lokey can find it." />

      <ol className="mt-1">
        {tracks.map((t, i) => (
          <li key={`${t.v}-${i}`} className="flex flex-wrap items-center gap-3 border-t-2 border-line-soft py-1.5">
            <span className="display w-6 shrink-0 text-right text-time text-fg-3">{String(i + 1).padStart(2, "0")}</span>
            <span className="min-w-0 flex-1 truncate text-sm text-fg">{t.t}</span>
            <IconButton label={`Remove ${t.t}`} onClick={() => setTracks((list) => list.filter((_, j) => j !== i))}>
              <X size={18} strokeWidth={2} aria-hidden="true" />
            </IconButton>
            <HookEditor
              track={t}
              onChange={(cue) => setTracks((list) => list.map((x, j) => (j === i ? withCue(x, cue) : x)))}
            />
          </li>
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Pill
          variant="solid"
          onClick={() => void save()}
          disabled={busy || !dirty || tracks.length === 0 || !title.trim()}
          aria-busy={busy}
        >
          Save changes
        </Pill>
        <span role="status" aria-live="polite" className={`flex items-center gap-1.5 text-sm ${isSaved ? "text-accent" : "text-fg"}`}>
          {note &&
            (isSaved ? (
              <Check size={16} strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <CircleAlert size={16} strokeWidth={1.75} aria-hidden="true" />
            ))}
          {note}
        </span>
      </div>
    </details>
  );
}
