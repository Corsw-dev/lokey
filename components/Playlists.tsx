"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { EmptyState, plainError } from "./States";
import { SiteFooter, SiteHeader, pageFrame } from "./SiteChrome";
import { isShareCode, TITLE_MAX, TRACKS_MAX, type StoredTrack } from "@/lib/playlists";
import { tracksFromLink } from "@/lib/addTracks";
import { rememberPlaylist, useSavedPlaylists, type Saved } from "@/lib/savedPlaylists";

// Mounted after hydration: the saved list lives in localStorage, so the server
// and the first client render both see it empty. Without this the empty state
// would flash for returning visitors.
const noop = () => () => {};

export function Playlists() {
  const mine = useSavedPlaylists();
  const [draft, setDraft] = useState<StoredTrack[]>([]);
  const [title, setTitle] = useState("");
  const [listed, setListed] = useState(false);
  const [url, setUrl] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<(Saved & { listed: boolean }) | null>(null);
  const [copied, setCopied] = useState(false);
  const hydrated = useSyncExternalStore(noop, () => true, () => false);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Couldn't copy that. Select the code and copy it by hand.");
    }
  }

  async function add() {
    setError(null);
    setBusy(true);
    try {
      const { tracks, name } = await tracksFromLink(url);
      const room = TRACKS_MAX - draft.length;
      if (room <= 0) throw new Error(`${TRACKS_MAX} tracks is the limit.`);
      if (tracks.length > room) {
        setError(`Only the first ${room} fit — ${TRACKS_MAX} tracks is the limit.`);
      }
      setDraft((d) => [...d, ...tracks.slice(0, room)]);
      // A playlist brings its own name; don't overwrite one already typed.
      if (name && !title.trim()) setTitle(name.slice(0, TITLE_MAX));
      setUrl("");
    } catch (e) {
      setError(plainError(e, "Could not add that."));
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/playlists", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, tracks: draft, public: listed }),
      });
      const data = (await res.json()) as { code?: string; editToken?: string; error?: string };
      if (!res.ok || !data.code) throw new Error(data.error ?? "");
      const entry: Saved = { code: data.code, title, editToken: data.editToken };
      rememberPlaylist(entry);
      setCreated({ ...entry, listed });
      setDraft([]);
      setTitle("");
      setListed(false);
    } catch (e) {
      setError(plainError(e, "Could not save that."));
    } finally {
      setBusy(false);
    }
  }

  async function importCode() {
    setError(null);
    const wanted = code.trim().toUpperCase();
    if (!isShareCode(wanted)) return setError("Codes are 10 characters.");

    setBusy(true);
    try {
      const res = await fetch(`/api/playlists/${wanted}`);
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { title: string };
      rememberPlaylist({ code: wanted, title: data.title }); // no edit token: read-only
      setCode("");
    } catch {
      setError("No playlist with that code.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader
        size="narrow"
        links={[
          { href: "/global", label: "Global" },
          { href: "/curated", label: "Curated" },
        ]}
      />

      <main id="main" className={`${pageFrame("narrow")} flex-1 py-8 sm:py-12`}>
        <h1 className="bc-title text-ink-1">Playlists</h1>
        <p className="mt-3 text-body text-ink-2">YouTube or Spotify links · get a code · send it on</p>

        {created && (
          <section aria-label="Your new playlist" className="mt-8 rounded-card border border-hairline bg-surface p-4 shadow-1 sm:p-5">
            <p className="text-overline uppercase text-ink-3">Share this</p>
            <p className="num mt-2 text-code tracking-[0.12em] text-ink-1">{created.code}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copy(created.code)}
                className="btn btn-secondary"
              >
                {copied ? "Copied" : "Copy code"}
              </button>
              <Link href={`/p/${created.code}`} className="btn btn-ghost">
                Open it
              </Link>
            </div>
            <p className="mt-4 text-caption text-ink-3">
              Anyone with the code can listen{created.listed ? ", and it's listed in Global" : ""}. Editing rights live in this browser only — clear your
              site data and they are gone for good, because there is no account to recover them from.
            </p>
          </section>
        )}

        {/* Build */}
        <section className="mt-10">
          <h2 className="text-heading text-ink-1">New playlist</h2>
          <div className="mt-3 flex gap-2">
            <input
              id="paste-link"
              className="field"
              aria-label="YouTube or Spotify link"
              placeholder="Paste a YouTube or Spotify link"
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

          {draft.length > 0 && (
            <>
              <ol className="mt-4 border-b border-hairline">
                {draft.map((t, i) => (
                  <li
                    key={`${t.v}-${i}`}
                    className="flex items-center gap-3 border-t border-hairline py-2"
                  >
                    <span className="num w-6 shrink-0 text-caption text-ink-3">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body-sm font-medium text-ink-1">{t.t}</span>
                      <span className="block truncate text-caption text-ink-2">{t.a}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setDraft((d) => d.filter((_, j) => j !== i))}
                      aria-label={`Remove ${t.t}`}
                      className="btn btn-ghost shrink-0"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ol>

              <div className="mt-4 flex gap-2">
                <input
                  className="field"
                  aria-label="Playlist name"
                  placeholder="Name it"
                  maxLength={TITLE_MAX}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => void create()}
                  disabled={busy || !title.trim() || draft.length === 0}
                  aria-busy={busy}
                  className="btn btn-primary shrink-0"
                >
                  Create
                </button>
              </div>
              <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-body-sm text-ink-2">
                <input
                  type="checkbox"
                  checked={listed}
                  onChange={(e) => setListed(e.target.checked)}
                  className="size-5"
                />
                Show in Global — anyone browsing Lokey can find it
              </label>
            </>
          )}
        </section>

        {/* Import */}
        <section className="mt-10">
          <h2 className="text-heading text-ink-1">Have a code?</h2>
          <div className="mt-3 flex gap-2">
            <input
              className="field num uppercase tracking-[0.12em]"
              aria-label="Playlist code"
              placeholder="ABCDE12345"
              maxLength={10}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void importCode();
                }
              }}
            />
            <button
              type="button"
              onClick={() => void importCode()}
              disabled={busy || !code}
              aria-busy={busy}
              className="btn btn-secondary shrink-0"
            >
              Import
            </button>
          </div>
        </section>

        <p
          role="status"
          aria-live="polite"
          className="mt-4 flex min-h-6 items-start gap-2 text-body-sm text-danger"
        >
          {error && (
            <>
              <CircleAlert size={16} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
              {error}
            </>
          )}
        </p>

        {/* Yours */}
        {hydrated && (
          <section className="mt-8">
            <h2 className="text-heading text-ink-1">Yours</h2>
            {mine.length > 0 ? (
              <ul className="mt-3 border-b border-hairline">
                {mine.map((p) => (
                  <li key={p.code} className="border-t border-hairline">
                    <Link
                      href={`/p/${p.code}`}
                      className="flex min-h-12 items-center justify-between gap-4 px-2 py-2 transition-colors hover:bg-well"
                    >
                      <span className="min-w-0 truncate text-body-sm font-medium text-ink-1">
                        {p.title}
                      </span>
                      <span className="num shrink-0 text-caption text-ink-3">{p.code}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                action={
                  <button
                    type="button"
                    onClick={() => document.getElementById("paste-link")?.focus()}
                    className="btn btn-secondary"
                  >
                    Paste a link
                  </button>
                }
              >
                Playlists you make or import show up here.
              </EmptyState>
            )}
          </section>
        )}
      </main>

      <SiteFooter size="narrow">
        <span className="text-caption text-ink-3">
          Unlisted unless you tick Show in Global. Otherwise a playlist exists only at its code.
        </span>
      </SiteFooter>
    </div>
  );
}
