import { useAction } from "convex/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@convex/_generated/api";
import { MAX_NOTE_SECONDS, type NoteChanges, type Sale } from "@shared/receipt/note";
import { useI18n } from "@/i18n";
import { useRequireConnection } from "@/lib/online";
import { MicrophoneError, type Recorder, startRecorder } from "@/lib/recorder";
import { useToast } from "@/ui/Toast";

/** Shorter than this, the button was pressed twice by accident. */
const SHORTEST = 600;

export type VoiceNote = {
  phase: "off" | "starting" | "recording" | "working";
  start: () => void;
  send: () => void;
  cancel: () => void;
  level: () => number;
};

/** Records what a person says and turns it into changes for the receipt. */
export function useVoiceNote({
  sale,
  onHeard,
}: {
  /** What is on the paper when the note is sent. */
  sale: () => Sale;
  onHeard: (changes: NoteChanges, transcript: string) => void;
}): VoiceNote {
  const { t } = useI18n();
  const { notify, reportError } = useToast();
  const listen = useAction(api.voice.listen);
  const requireConnection = useRequireConnection();
  const [phase, setPhase] = useState<VoiceNote["phase"]>("off");
  const recorder = useRef<Recorder | null>(null);
  const startedAt = useRef(0);
  /** Changes when the note is cancelled or the page left: what arrives later is ignored. */
  const turn = useRef(0);

  const cancel = useCallback(() => {
    turn.current++;
    recorder.current?.cancel();
    recorder.current = null;
    setPhase("off");
  }, []);
  useEffect(
    () => () => {
      turn.current++;
      recorder.current?.cancel();
    },
    [],
  );

  const fail = (error: unknown) => {
    cancel();
    if (error instanceof MicrophoneError) notify(t.voice[error.problem], "error");
    else reportError(error);
  };

  const start = async () => {
    if (phase !== "off") return;
    const mine = ++turn.current;
    setPhase("starting");
    try {
      const opened = await startRecorder();
      if (turn.current !== mine) return opened.cancel();
      recorder.current = opened;
      startedAt.current = Date.now();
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
    try {
      const note = await recording.stop();
      await requireConnection();
      const { transcript, changes } = await listen({ ...note, sale: sale() });
      if (turn.current !== mine) return;
      setPhase("off");
      if (changes) onHeard(changes, transcript);
      else notify(transcript ? t.voice.nothing(transcript) : t.voice.silence, "error");
    } catch (error) {
      if (turn.current === mine) fail(error);
    }
  };

  const latestSend = useRef(send);
  useEffect(() => {
    latestSend.current = send;
  });
  useEffect(() => {
    if (phase !== "recording") return;
    const timer = setTimeout(() => void latestSend.current(), MAX_NOTE_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [phase]);

  return {
    phase,
    start: () => void start(),
    send: () => void send(),
    cancel,
    level: useCallback(() => recorder.current?.level() ?? 0, []),
  };
}
