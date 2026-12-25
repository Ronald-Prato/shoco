import { useMutation } from "convex/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@convex/_generated/api";
import type { DraftInput } from "./form";

/**
 * "invalid" waits for a number to be corrected. "conflict" waits for the person to
 * choose between this version and the one saved from another window.
 */
export type SaveState = "untouched" | "invalid" | "saving" | "saved" | "failed" | "conflict";

const DELAY = 700;

type Options = {
  draftKey: string;
  draft: DraftInput;
  /** While a number cannot be read, nothing is saved: a guess would change an amount. */
  valid: boolean;
  /** The revision that the editor opened, or null for a new draft. */
  revision: number | null;
  /** The revision on the server now, or null if the draft is not there. */
  remote: number | null;
};

/**
 * Saves the draft a moment after the last change, one save at a time, each based on
 * the revision before it. A new invoice is only created once something is typed, so
 * opening the editor leaves nothing behind.
 */
export function useAutosave({ draftKey, draft, valid, revision, remote }: Options) {
  const saveDraft = useMutation(api.invoices.saveDraft);
  const text = JSON.stringify(draft);
  const [stored, setStored] = useState({ text, revision });
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [held, setHeld] = useState(false);

  const changed = text !== stored.text;
  // The answer to our own save arrives with the update it caused, never after it.
  const newer = !sending && remote !== null && remote > (stored.revision ?? 0);
  const deleted = remote === null && stored.revision !== null && failed === text;
  const conflict = !held && changed && (newer || deleted);

  const latest = useRef({ draft, text, saveable: valid && !conflict });
  const base = useRef(stored);
  const paused = useRef(false);
  const running = useRef<Promise<void> | null>(null);

  const flush = useCallback(async () => {
    const save = async (now: typeof latest.current) => {
      setSending(true);
      try {
        const next = await saveDraft({
          key: draftKey,
          draft: now.draft,
          base: base.current.revision,
        });
        base.current = { text: now.text, revision: next };
        setStored(base.current);
        setFailed(null);
      } catch (error) {
        console.warn(error);
        setFailed(now.text);
      }
      setSending(false);
    };
    let tried: string | null = null;
    // More may be typed while a save is on its way: it goes in the next one.
    while (!running.current) {
      const now = latest.current;
      const nothing = now.text === base.current.text || now.text === tried;
      if (paused.current || !now.saveable || nothing) return;
      tried = now.text;
      running.current = save(now);
      await running.current;
      running.current = null;
    }
  }, [draftKey, saveDraft]);

  useEffect(() => {
    latest.current = { draft, text, saveable: valid && !conflict };
  });
  useEffect(() => {
    if (!valid || !changed) return;
    const timer = setTimeout(() => void flush(), DELAY);
    return () => clearTimeout(timer);
  }, [text, valid, changed, flush]);

  // Leaving the page or hiding the tab saves what is still waiting.
  useEffect(() => {
    const onHide = () => void flush();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      onHide();
    };
  }, [flush]);

  /** Stops saving, to issue or delete the draft. Returns the revision to do it on. */
  const hold = useCallback(async () => {
    paused.current = true;
    setHeld(true);
    await running.current;
    return base.current.revision;
  }, []);
  const release = useCallback(() => {
    paused.current = false;
    setHeld(false);
  }, []);
  /** Settles a conflict by saving this version over the other one. */
  const keepMine = () => {
    base.current = { ...base.current, revision: remote };
    setStored(base.current);
    latest.current.saveable = valid;
    void flush();
  };

  const calm = stored.revision === null ? "untouched" : "saved";
  const busy = failed === text && !sending ? "failed" : "saving";
  const state: SaveState = conflict ? "conflict" : !valid ? "invalid" : changed ? busy : calm;
  return {
    state,
    /** There is a newer version, and nothing typed here would be lost by showing it. */
    outdated: newer && !changed && !held,
    held,
    exists: stored.revision !== null,
    retry: flush,
    hold,
    release,
    keepMine,
  };
}
