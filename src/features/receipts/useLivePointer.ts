import { useAction } from "convex/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import type { ReceiptField } from "@shared/receipt/fields";
import { MAX_LIVE_TEXT, type Sale } from "@shared/receipt/note";
import { transcribeLive } from "@/lib/liveTranscript";
import { useMutation } from "@/lib/online";
import type { Recorder } from "@/lib/recorder";

/** Between two looks at what was said. */
const PACE = 250;
/** Long enough to see which blanks are about to change. */
const NOTICE = 700;
const NONE: ReadonlySet<ReceiptField> = new Set();

const pause = (time: number) => new Promise((done) => setTimeout(done, time));

/**
 * The blanks that a voice note is about, found while it is being said. It is a hint: if it
 * fails, the note goes on without it.
 */
export function useLivePointer(sale: () => Sale) {
  const follow = useAction(api.voice.follow);
  const point = useAction(api.voice.point);
  const followed = useMutation(api.voice.followed);
  const [fields, setFields] = useState(NONE);
  const shown = useRef(NONE);
  const live = useRef<{ finish: () => void; close: () => void } | null>(null);
  const show = useCallback((next: ReadonlySet<ReceiptField>) => {
    shown.current = next;
    setFields(next);
  }, []);

  const stop = useCallback(() => {
    live.current?.close();
    live.current = null;
    show(NONE);
  }, [show]);
  useEffect(() => () => live.current?.close(), []);

  /** The note is what all of it is counted on. */
  const start = (recorder: Recorder, note: Promise<Id<"voiceNotes">>) => {
    let text = "";
    let asked = "";
    let busy = false;
    let over = false;
    const look = async () => {
      if (busy) return;
      busy = true;
      try {
        while (!over && text !== asked) {
          asked = text;
          const lit = [...shown.current];
          const found = await point({
            note: await note,
            transcript: asked.slice(-MAX_LIVE_TEXT),
            sale: sale(),
            lit,
          });
          if (over) return;
          show(new Set(found as ReceiptField[]));
          await pause(PACE);
        }
      } catch {
        close();
      } finally {
        busy = false;
      }
    };
    const secret = note.then((id) => follow({ note: id }));
    const transcript = transcribeLive(recorder, secret, {
      onText: (said) => {
        text = said;
        void look();
      },
      // If this does not arrive, the backend counts the length of the note.
      onUse: (use) => void note.then((id) => followed({ note: id, ...use })).catch(() => {}),
    });
    const close = () => {
      over = true;
      transcript.close();
    };
    live.current = { finish: transcript.finish, close };
  };

  /** Shows what is really going to change, and waits if it was not showing yet. */
  const announce = async (changed: ReadonlySet<ReceiptField>) => {
    live.current?.close();
    const known = [...changed].every((field) => shown.current.has(field));
    show(changed);
    if (!known) await pause(NOTICE);
  };

  return {
    fields,
    start,
    /** The last words may still be on their way. */
    finish: () => live.current?.finish(),
    announce,
    stop,
  };
}
