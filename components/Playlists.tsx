"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, CircleAlert, Copy, Globe, Lock, X } from "lucide-react";
import { EmptyState, plainError } from "./States";
import { SiteFooter, SiteHeader, pageFrame } from "./SiteChrome";
import { Switch } from "./Switch";
import { isShareCode, TITLE_MAX, TRACKS_MAX, type StoredTrack } from "@/lib/playlists";
import { tracksFromLink } from "@/lib/addTracks";
import { rememberPlaylist, useSavedPlaylists, type Saved } from "@/lib/savedPlaylists";

// Mounted after hydration: the saved list lives in localStorage, so the server
// and the first client render both see it empty. Without this the empty state
// would flash for returning visitors.
const noop = () => () => {};

const NOT_A_CODE = "That doesn't look like a code. Codes are 10 letters and digits, without I, L, O or U.";

/** A line of feedback under a field: danger text with a small alert icon.
 *  Reserved height, so the page does not jump when it appears. */
function Problem({ children }: { children: string | null }) {
  return (
    <p role="status" aria-live="polite" className="mt-1.5 flex min-h-5 items-start gap-1.5 text-caption text-danger">
      {children && (
        <>
          <CircleAlert size={14} strokeWidth={1.75} aria-hidden="true" className="mt-px shrink-0" />
          {children}
        </>
      )}
    </p>
  );
}

export function Playlists() {
  const mine = useSavedPlaylists();
  const [draft, setDraft] = useState<StoredTrack[]>([]);
  const [title, setTitle] = useState("");
  const [listed, setListed] = useState(false);
  const [url, setUrl] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [created, setCreated] = useState<(Saved & { listed: boolean }) | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const hydrated = useSyncExternalStore(noop, () => true, () => false);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied((c) => (c === text ? null : c)), 2000);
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
      const entry: Saved = { code: data.code, title, editToken: data.editToken, tracks: draft.length, listed };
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
    setCodeError(null);
    const wanted = code.trim().toUpperCase();
    if (!isShareCode(wanted)) return setCodeError(NOT_A_CODE);

    setBusy(true);
    try {
      const res = await fetch(`/api/playlists/${wanted}`);
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { title: string; tracks?: unknown[]; public?: boolean };
      // no edit token: read-only
      rememberPlaylist({
        code: wanted,
        title: data.title,
        tracks: Array.isArray(data.tracks) ? data.tracks.length : undefined,
        listed: typeof data.public === "boolean" ? data.public : undefined,
      });
      setCode("");
    } catch {
      setCodeError("No playlist with that code.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader
        links={[
          { href: "/global", label: "Global" },
          { href: "/curated", label: "Curated" },
        ]}
      />

      <main id="main" className={`${pageFrame("form")} flex-1 py-6 sm:py-8`}>
        <h1 className="text-title text-ink-1">Playlists</h1>
        <p className="mt-1 text-body-sm text-ink-2">YouTube or Spotify links · get a code · send it on</p>

        <div className="mt-6 grid gap-8 lg:grid-cols-[420px_minmax(0,1fr)] lg:gap-12">
          {/* New playlist */}
          <section aria-labelledby="new-h">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="new-h" className="text-heading text-ink-1">
                New playlist
              </h2>
              {draft.length > 0 && (
                <span className="num text-caption text-ink-3">
                  {draft.length} / {TRACKS_MAX}
                </span>
              )}
            </div>

            {created && (
              <div className="mt-3 rounded-card border border-hairline bg-surface p-3 shadow-1">
                <p className="flex items-center gap-1.5 text-label text-secondary-strong">
                  <Check size={14} strokeWidth={2} aria-hidden="true" />
                  Saved
                </p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="num text-code tracking-[0.08em] text-ink-1">{created.code}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => void copy(created.code)} className="btn btn-secondary btn-sm">
                      <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
                      {copied === created.code ? "Copied" : "Copy"}
                    </button>
                    <Link href={`/p/${created.code}`} className="btn btn-ghost btn-sm">
                      Open
                    </Link>
                  </span>
                </div>
                <p className="mt-2 text-caption text-ink-3">
                  Anyone with the code can listen{created.listed ? ", and it's listed in Global" : ""}. Editing rights live in this browser only — clear your
                  site data and they are gone for good, because there is no account to recover them from.
                </p>
              </div>
            )}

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
            <Problem>{error}</Problem>

            {draft.length > 0 && (
              <>
                <ol className="mt-1 border-b border-hairline">
                  {draft.map((t, i) => (
                    <li key={`${t.v}-${i}`} className="flex items-center gap-3 border-t border-hairline py-1.5">
                      <span className="num w-6 shrink-0 text-right text-caption text-ink-3">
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
                        className="btn btn-ghost btn-sm btn-icon shrink-0"
                      >
                        <X size={16} strokeWidth={1.75} aria-hidden="true" />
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
                <Switch
                  checked={listed}
                  onChange={setListed}
                  label="Show in Global"
                  help="Anyone browsing Lokey can find it."
                />
              </>
            )}
          </section>

          {/* Yours, and the slim code row */}
          <section aria-labelledby="yours-h">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="yours-h" className="text-heading text-ink-1">
                Yours
              </h2>
              {hydrated && mine.length > 0 && <span className="num text-caption text-ink-3">{mine.length}</span>}
            </div>

            {hydrated &&
              (mine.length > 0 ? (
                <ul className="mt-3 border-b border-hairline">
                  {mine.map((p) => (
                    <li key={p.code} className="flex items-center border-t border-hairline">
                      <Link
                        href={`/p/${p.code}`}
                        className="flex min-h-14 min-w-0 flex-1 items-center justify-between gap-3 px-2 py-2 transition-colors hover:bg-well"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-body-sm font-medium text-ink-1">{p.title}</span>
                          <span className="num block text-caption text-ink-3">{p.code}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          {p.listed === true && (
                            <span className="badge badge-green">
                              <Globe size={12} strokeWidth={1.75} aria-hidden="true" />
                              Public
                            </span>
                          )}
                          {p.listed === false && (
                            <span className="badge">
                              <Lock size={12} strokeWidth={1.75} aria-hidden="true" />
                              Private
                            </span>
                          )}
                          {typeof p.tracks === "number" && <span className="badge num">{p.tracks} tracks</span>}
                        </span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => void copy(p.code)}
                        aria-label={`Copy code ${p.code}`}
                        className="btn btn-ghost btn-sm btn-icon shrink-0"
                      >
                        {copied === p.code ? (
                          <Check size={16} strokeWidth={2} aria-hidden="true" className="text-secondary-strong" />
                        ) : (
                          <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
                        )}
                      </button>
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
              ))}

            <div className="mt-6">
              <label htmlFor="code-in" className="text-label text-ink-2">
                Have a code?
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="code-in"
                  className="field num uppercase tracking-[0.1em]"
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
              <Problem>{codeError}</Problem>
            </div>
          </section>
        </div>
      </main>

      <SiteFooter>
        <span className="text-caption text-ink-3">
          Unlisted unless you switch on Show in Global. Otherwise a playlist exists only at its code.
        </span>
      </SiteFooter>
    </div>
  );
}
