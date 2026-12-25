import { useMutation } from "convex/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@convex/_generated/api";
import type { DraftInput } from "./form";

export type SaveState = "untouched" | "pending" | "saving" | "saved" | "failed";

const DELAY = 700;

/**
 * Saves the draft a moment after the last change. A new invoice is only
 * created once something is typed, so opening the editor leaves nothing behind.
 */
export function useAutosave(key: string, draft: DraftInput) {
  const saveDraft = useMutation(api.invoices.saveDraft);
  const text = JSON.stringify(draft);
  const latest = useRef({ draft, text });
  const savedText = useRef(text);
  const paused = useRef(false);
  const [state, setState] = useState<SaveState>("untouched");

  const flush = useCallback(async () => {
    const { draft: current, text: currentText } = latest.current;
    if (paused.current || currentText === savedText.current) return;
    const before = savedText.current;
    savedText.current = currentText;
    setState("saving");
    try {
      await saveDraft({ key, draft: current });
      if (latest.current.text === currentText) setState("saved");
    } catch (error) {
      console.error(error);
      // Forget this attempt, so the next change or a retry sends everything again.
      if (savedText.current === currentText) savedText.current = before;
      setState("failed");
    }
  }, [key, saveDraft]);

  useEffect(() => {
    latest.current = { draft, text };
    if (text === savedText.current) return;
    setState("pending");
    const timer = setTimeout(() => void flush(), DELAY);
    return () => clearTimeout(timer);
    // `draft` changes identity on every render; `text` says whether it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, flush]);

  // Leaving the page or hiding the tab saves what is still waiting.
  useEffect(() => {
    const onHide = () => void flush();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      onHide();
    };
  }, [flush]);

  /** While the draft is being issued or deleted, saving it again would be wrong. */
  const pause = useCallback((value: boolean) => {
    paused.current = value;
  }, []);

  return { state, retry: flush, pause };
}
