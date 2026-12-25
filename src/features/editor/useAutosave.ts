import { useMutation } from "convex/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@convex/_generated/api";
import { useUnloadWarning } from "@/lib/leaveGuard";
import type { DraftInput, EditorForm } from "./form";
import type { UnsentStore } from "./unsent";

/**
 * "invalid" waits for a number to be corrected. "conflict" waits for the person to
 * choose between this version and the one saved from another window.
 */
export type SaveState = "untouched" | "invalid" | "saving" | "saved" | "failed" | "conflict";

const DELAY = 700;

type Options = {
  draftKey: string;
  form: EditorForm;
  /** The form as the server gets it. */
  draft: DraftInput;
  /** While a number cannot be read, nothing is saved: a guess would change an amount. */
  valid: boolean;
  /** The draft that the editor started from, as JSON, and its revision. Null if it is new. */
  start: { text: string; revision: number | null };
  /** The revision on the server now, or null if the draft is not there. */
  remote: number | null;
  /** Keeps on the device what the server does not have yet. */
  unsent: UnsentStore;
};

/**
 * Saves the draft a moment after the last change, one save at a time, each based on
 * the revision before it. A new invoice is only created once something is typed, so
 * opening the editor leaves nothing behind.
 */
export function useAutosave(options: Options) {
  const { draftKey, form, draft, valid, start, remote, unsent } = options;
  const saveDraft = useMutation(api.invoices.saveDraft);
  const text = JSON.stringify(draft);
  const [stored, setStored] = useState(start);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [held, setHeld] = useState(false);

  const changed = text !== stored.text || !valid;
  // The answer to our own save arrives with the update it caused, never after it.
  const newer = !sending && remote !== null && remote > (stored.revision ?? 0);
  const deleted = !sending && remote === null && stored.revision !== null;
  const conflict = !held && ((changed && newer) || deleted);
  /** Something here is not on the server. */
  const unsaved = changed || deleted;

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
        // Here too, because the editor may be closed by now.
        if (latest.current.text === now.text) unsent.clear();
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
  }, [draftKey, saveDraft, unsent]);

  useEffect(() => {
    latest.current = { draft, text, saveable: valid && !conflict };
  });
  useEffect(() => {
    if (!valid || !changed) return;
    const timer = setTimeout(() => void flush(), DELAY);
    return () => clearTimeout(timer);
  }, [text, valid, changed, flush]);

  useEffect(() => {
    if (held) return;
    if (unsaved) unsent.write({ form, revision: stored.revision });
    else unsent.clear();
  }, [unsaved, held, form, stored.revision, unsent]);
  useUnloadWarning(unsaved && !held);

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
  /** The draft was issued, deleted or left behind: nothing of it has to be kept. */
  const finish = useCallback(async () => {
    await hold();
    unsent.clear();
  }, [hold, unsent]);
  const release = useCallback(() => {
    paused.current = false;
    setHeld(false);
  }, []);
  /** Settles a conflict by saving this version over the other one. */
  const keepMine = () => {
    // Without a text, it is saved even if nothing was typed since.
    base.current = { text: "", revision: remote };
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
    /** Whether there is something to delete that this window has seen. */
    deletable: stored.revision !== null && !conflict,
    retry: flush,
    hold,
    release,
    finish,
    keepMine,
  };
}
