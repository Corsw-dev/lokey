"use client";

import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, CircleAlert, Copy, X } from "lucide-react";
import { EmptyState, plainError } from "./States";
import { IconButton } from "./IconButton";
import { Pill, PillLink } from "./Pill";
import { Switch } from "./Switch";
import { TopBar } from "./TopBar";
import { isShareCode, TITLE_MAX, TRACKS_MAX, type StoredTrack } from "@/lib/playlists";
import { tracksFromLink } from "@/lib/addTracks";
import { rememberPlaylist, useSavedPlaylists, type Saved } from "@/lib/savedPlaylists";
import { songCount } from "@/lib/setlist";

// Mounted after hydration: the saved list lives in localStorage, so the server
// and the first client render both see it empty. Without this the empty state
// would flash for returning visitors.
const noop = () => () => {};

const NOT_A_CODE = "That doesn't look like a code. Codes are 10 letters and digits, without I, L, O or U.";

/** A line of feedback under a field: a plain sentence with a small alert icon
 *  (so it does not depend on colour). Reserved height, so the page does not jump. */
function Problem({ children }: { children: string | null }) {
  return (
    <p role="status" aria-live="polite" className="mt-2 flex min-h-5 items-start gap-1.5 text-sm text-fg">
      {children && (
        <>
          <CircleAlert size={16} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
          {children}
        </>
      )}
    </p>
  );
}

/** The picker's "Paste a link" sends people here with `?link=`. Reading the
 *  query is the one thing on this page that has to wait for the browser, so it
 *  is its own little component inside a Suspense boundary: the rest of the page
 *  stays static. It hands the link over once. */
function LinkFromUrl({ onLink }: { onLink: (link: string) => void }) {
  const link = useSearchParams().get("link");
  const done = useRef(false);
  useEffect(() => {
    if (link && !done.current) {
      done.current = true;
      onLink(link);
    }
  }, [link, onLink]);
  return null;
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

  async function add(text = url) {
    setError(null);
    setBusy(true);
    try {
      const { tracks, name } = await tracksFromLink(text);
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
    <div className="min-h-dvh">
      <TopBar
        links={[
          { href: "/global", label: "Global" },
          { href: "/curated", label: "Curated" },
        ]}
      />
      <Suspense fallback={null}>
        <LinkFromUrl
          onLink={(link) => {
            setUrl(link);
            void add(link);
          }}
        />
      </Suspense>

      <main id="main" className="frame pb-16 pt-4">
        <h1 className="display text-balance text-page">Playlists</h1>
        <p className="mt-2 max-w-[60ch] text-fg-2">Paste YouTube or Spotify links, get a code, send it on. No sign-up.</p>

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
          {/* New playlist */}
          <section aria-labelledby="new-h" className="min-w-0">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="new-h" className="display text-card-name">
                New playlist
              </h2>
              {draft.length > 0 && (
                <span className="display text-time text-fg-3">
                  {draft.length} / {TRACKS_MAX}
                </span>
              )}
            </div>

            {created && (
              <div className="card mt-3 p-4">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-accent">
                  <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                  Saved
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="display text-2xl tracking-[0.08em]">{created.code}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    <Pill variant="outline" onClick={() => void copy(created.code)}>
                      <Copy size={16} strokeWidth={2} aria-hidden="true" />
                      {copied === created.code ? "Copied" : "Copy"}
                    </Pill>
                    <PillLink href={`/p/${created.code}`} variant="solid">
                      Open
                    </PillLink>
                  </span>
                </div>
                <p className="mt-3 text-xs text-fg-3">
                  Anyone with the code can listen{created.listed ? ", and it's listed in Global" : ""}. Editing rights live in this browser only — clear your
                  site data and they are gone for good, because there is no account to recover them from.
                </p>
              </div>
            )}

            <div className="mt-3 flex gap-2">
              <input
                id="paste-link"
                className="input"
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
              <Pill variant="outline" onClick={() => void add()} disabled={busy || !url} aria-busy={busy} className="shrink-0">
                Add
              </Pill>
            </div>
            <Problem>{error}</Problem>

            {draft.length > 0 && (
              <>
                <ol className="mt-1">
                  {draft.map((t, i) => (
                    <li key={`${t.v}-${i}`} className="flex items-center gap-3 border-t-2 border-line-soft py-1.5">
                      <span className="display w-6 shrink-0 text-right text-time text-fg-3">{String(i + 1).padStart(2, "0")}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-fg">{t.t}</span>
                        <span className="block truncate text-xs text-fg-3">{t.a}</span>
                      </span>
                      <IconButton label={`Remove ${t.t}`} onClick={() => setDraft((d) => d.filter((_, j) => j !== i))}>
                        <X size={18} strokeWidth={2} aria-hidden="true" />
                      </IconButton>
                    </li>
                  ))}
                </ol>

                <div className="mt-4 flex gap-2">
                  <input
                    className="input"
                    aria-label="Playlist name"
                    placeholder="Name it"
                    maxLength={TITLE_MAX}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <Pill
                    variant="solid"
                    onClick={() => void create()}
                    disabled={busy || !title.trim() || draft.length === 0}
                    aria-busy={busy}
                    className="shrink-0"
                  >
                    Create
                  </Pill>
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

          {/* Yours, and the code row */}
          <section aria-labelledby="yours-h" className="min-w-0">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="yours-h" className="display text-card-name">
                Yours
              </h2>
              {hydrated && mine.length > 0 && <span className="display text-time text-fg-3">{mine.length}</span>}
            </div>

            {hydrated &&
              (mine.length > 0 ? (
                <ul className="mt-3 grid gap-3">
                  {mine.map((p) => (
                    <li key={p.code} className="card flex items-center gap-1 pr-1.5">
                      <Link href={`/p/${p.code}`} className="min-w-0 flex-1 rounded-md px-4 py-3 hover:bg-line-soft">
                        <span className="display line-clamp-2 block text-card-name">{p.title}</span>
                        <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-3">
                          <span className="display text-time tracking-[0.06em]">{p.code}</span>
                          {typeof p.tracks === "number" && <span>{songCount(p.tracks)}</span>}
                          {p.listed === true && <span>Public</span>}
                          {p.listed === false && <span>Private</span>}
                        </span>
                      </Link>
                      <IconButton label={`Copy code ${p.code}`} onClick={() => void copy(p.code)}>
                        {copied === p.code ? (
                          <Check size={18} strokeWidth={2.5} aria-hidden="true" className="text-accent" />
                        ) : (
                          <Copy size={18} strokeWidth={2} aria-hidden="true" />
                        )}
                      </IconButton>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-3">
                  <EmptyState
                    action={
                      <Pill variant="outline" onClick={() => document.getElementById("paste-link")?.focus()}>
                        Paste a link
                      </Pill>
                    }
                  >
                    Playlists you make or import show up here.
                  </EmptyState>
                </div>
              ))}

            <div className="mt-8">
              <label htmlFor="code-in" className="cap">
                Have a code?
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  id="code-in"
                  className="input uppercase tracking-[0.1em]"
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
                <Pill variant="outline" onClick={() => void importCode()} disabled={busy || !code} aria-busy={busy} className="shrink-0">
                  Import
                </Pill>
              </div>
              <Problem>{codeError}</Problem>
            </div>
          </section>
        </div>

        <p className="mt-10 max-w-[60ch] text-xs text-fg-3">
          Unlisted unless you switch on Show in Global. Otherwise a playlist exists only at its code.
        </p>
      </main>
    </div>
  );
}
