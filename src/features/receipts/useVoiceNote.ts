import { useAction } from "convex/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { secondsFor } from "@shared/credits";
import { changedFields, type ReceiptField } from "@shared/receipt/fields";
import { MAX_NOTE_SECONDS, type NoteChanges, type Sale } from "@shared/receipt/note";
import type { Credits } from "@/features/credits/useCredits";
import { appErrorCode, useI18n } from "@/i18n";
import { newKey } from "@/lib/key";
import { useMutation, useRequireConnection } from "@/lib/online";
import { MicrophoneError, type Recorder, startRecorder } from "@/lib/recorder";
import { useToast } from "@/ui/Toast";
import { useLivePointer } from "./useLivePointer";

/** Shorter than this, the button was pressed twice by accident. */
const SHORTEST = 600;

export type VoiceNote = {
  phase: "off" | "starting" | "recording" | "working";
  start: () => void;
  send: () => void;
  cancel: () => void;
  level: () => number;
  /** The blanks it is about: found while it is being said, and sure right before they change. */
  fields: ReadonlySet<ReceiptField>;
};

/** Records what a person says and turns it into changes for the receipt. */
export function useVoiceNote({
  sale,
  credits,
  onHeard,
  onNoCredits,
}: {
  /** What is on the paper when the note is sent. */
  sale: () => Sale;
  onHeard: (changes: NoteChanges) => void;
  /** Undefined until they are known. The note ends when they do. */
  credits: Credits | undefined;
  onNoCredits: () => void;
}): VoiceNote {
  const { t } = useI18n();
  const { notify, reportError } = useToast();
  const listen = useAction(api.voice.listen);
  const openNote = useMutation(api.voice.start);
  const cancelNote = useMutation(api.voice.cancel);
  const requireConnection = useRequireConnection();
  const [phase, setPhase] = useState<VoiceNote["phase"]>("off");
  const recorder = useRef<Recorder | null>(null);
  const startedAt = useRef(0);
  /** Of the note that is being recorded or read. It holds a credit until it is settled. */
  const note = useRef<Promise<Id<"voiceNotes">> | null>(null);
  /** Changes when the note is cancelled or the page left: what arrives later is ignored. */
  const turn = useRef(0);
  const pointer = useLivePointer(sale);
  const { stop: stopPointing } = pointer;

  /** Gives the credit back. Without this, the backend does it after a while. */
  const letGo = useCallback(() => {
    const open = note.current;
    note.current = null;
    void open?.then((id) => cancelNote({ note: id })).catch(() => {});
  }, [cancelNote]);
  const cancel = useCallback(() => {
    turn.current++;
    letGo();
    recorder.current?.cancel();
    recorder.current = null;
    stopPointing();
    setPhase("off");
  }, [letGo, stopPointing]);
  useEffect(
    () => () => {
      turn.current++;
      letGo();
      recorder.current?.cancel();
    },
    [letGo],
  );

  const fail = (error: unknown) => {
    cancel();
    if (appErrorCode(error) === "noCredits") onNoCredits();
    else if (error instanceof MicrophoneError) notify(t.voice[error.problem], "error");
    else reportError(error);
  };

  const start = async () => {
    if (phase !== "off") return;
    if (credits?.free === 0) return onNoCredits();
    const mine = ++turn.current;
    setPhase("starting");
    try {
      const opened = await startRecorder();
      if (turn.current !== mine) return opened.cancel();
      recorder.current = opened;
      startedAt.current = Date.now();
      const opening = openNote({ key: newKey() });
      note.current = opening;
      // It records meanwhile, so nobody waits to talk.
      opening.catch((error: unknown) => {
        if (turn.current === mine) fail(error);
      });
      pointer.start(opened, opening);
      setPhase("recording");
    } catch (error) {
      if (turn.current === mine) fail(error);
    }
  };

  const send = async () => {
    const recording = recorder.current;
    if (!recording) return;
    if (Date.now() - startedAt.current < SHORTEST) {
      cancel();
      return notify(t.voice.silence, "error");
    }
    recorder.current = null;
    const mine = turn.current;
    setPhase("working");
    pointer.finish();
    try {
      const recorded = await recording.stop();
      await requireConnection();
      const id = await note.current;
      if (turn.current !== mine || !id) return;
      const before = sale();
      const { transcript, changes } = await listen({ note: id, ...recorded, sale: before });
      if (turn.current !== mine) return;
      note.current = null;
      if (changes) await pointer.announce(changedFields(before, changes));
      if (turn.current !== mine) return;
      stopPointing();
      setPhase("off");
      if (changes) onHeard(changes);
      else notify(transcript ? t.voice.nothing(transcript) : t.voice.silence, "error");
    } catch (error) {
      if (turn.current === mine) fail(error);
    }
  };

  const latestSend = useRef(send);
  useEffect(() => {
    latestSend.current = send;
  });
  // The one that this note set aside is for it too. What another device spends meanwhile is not.
  const longest = credits
    ? secondsFor(Math.max(1, credits.free + Math.min(1, credits.held)))
    : MAX_NOTE_SECONDS;
  // Where the credits end, what was said until then is sent.
  useEffect(() => {
    if (phase !== "recording") return;
    const rest = startedAt.current + longest * 1000 - Date.now();
    const timer = setTimeout(() => void latestSend.current(), rest);
    return () => clearTimeout(timer);
  }, [phase, longest]);

  return {
    phase,
    start: () => void start(),
    send: () => void send(),
    cancel,
    level: useCallback(() => recorder.current?.level() ?? 0, []),
    fields: pointer.fields,
  };
}
