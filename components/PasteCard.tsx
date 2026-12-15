"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { pasteTarget } from "@/lib/rooms";
import { Pill } from "./Pill";

/** "Paste a link": the dashed card. Closed it is one button; open it is a field
 *  and Add. A good link goes to the create flow on /playlists (`?link=`), which
 *  adds it; anything else gets a sentence here and stays put. */
export function PasteCard() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-dashed="true"
        className="card flex min-h-[62px] w-full cursor-pointer items-center gap-3.5 py-2 pl-2.5 pr-3.5 text-left"
      >
        <i aria-hidden="true" className="block size-10 shrink-0 rounded-sm bg-line-soft" />
        <span className="min-w-0 flex-1">
          <span className="display block text-card-name">Paste a link</span>
          <span className="mt-1 block text-xs text-fg-3">YouTube or Spotify</span>
        </span>
        <Plus size={22} strokeWidth={2.5} aria-hidden="true" className="shrink-0 text-fg-3" />
      </button>
    );
  }

  return (
    <form
      data-dashed="true"
      className="card p-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        const target = pasteTarget(text);
        if ("error" in target) setError(target.error);
        else router.push(target.href);
      }}
    >
      <label htmlFor="paste-room-link" className="cap">
        Paste a link
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id="paste-room-link"
          className="input"
          autoFocus
          autoComplete="off"
          inputMode="url"
          placeholder="A YouTube or Spotify link"
          value={text}
          aria-invalid={error !== null}
          aria-describedby="paste-room-error"
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
        />
        <Pill type="submit" variant="solid" disabled={text.trim() === ""} className="shrink-0">
          Add
        </Pill>
      </div>
      <p id="paste-room-error" role="status" aria-live="polite" className="mt-2 min-h-5 text-sm text-fg">
        {error}
      </p>
    </form>
  );
}
