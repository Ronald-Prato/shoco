/** What is being said, while it is being said. The recording is still the one that counts. */
import type { Recorder } from "./recorder";

const ADDRESS = "wss://api.openai.com/v1/realtime?intent=transcription";
/** 24,000 samples of 16 bits. */
const BYTES_PER_SECOND = 48_000;
/** For OpenAI to say how much sound it charges, once there is no more. */
const LAST_WORD = 15_000;

/** The sound that was charged: as OpenAI says, or as counted here if it was cut short. */
export type LiveUse = { seconds: number; source: "openai" | "app" };

export type LiveTranscript = {
  /** Nothing more will be said: it asks for the last words. */
  finish: () => void;
  /** No more text. After `finish`, it still waits to know what it cost. */
  close: () => void;
};

const base64 = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)));

type Event = { type: string; delta?: string; usage?: { seconds?: unknown } };

export function transcribeLive(
  recorder: Recorder,
  /** A key that lasts for seconds, or null if there is no live text. */
  secret: Promise<string | null>,
  {
    onText,
    onUse,
  }: {
    /** With everything said so far. If it cannot connect, it is never called. */
    onText: (text: string) => void;
    /** Once, if there was a key. */
    onUse: (use: LiveUse) => void;
  },
): LiveTranscript {
  // What is said before it connects waits here, so the first words are not lost.
  const waiting: { message: string; bytes: number }[] = [];
  let socket: WebSocket | null = null;
  let closed = false;
  let finished = false;
  let text = "";
  let bytes = 0;
  let told = false;
  const tellUse = (seconds?: unknown) => {
    if (told) return;
    told = true;
    onUse(
      typeof seconds === "number"
        ? { seconds, source: "openai" }
        : { seconds: Math.ceil(bytes / BYTES_PER_SECOND), source: "app" },
    );
  };
  const send = (event: object, size = 0) => {
    const message = JSON.stringify(event);
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(message);
      bytes += size;
    } else {
      waiting.push({ message, bytes: size });
    }
  };
  const stopListening = recorder.listen((sound) =>
    send({ type: "input_audio_buffer.append", audio: base64(sound) }, sound.byteLength),
  );
  const close = () => {
    closed = true;
    stopListening();
    if (finished && socket?.readyState === WebSocket.OPEN) return;
    waiting.length = 0;
    socket?.close();
  };
  secret.then((value) => {
    if (!value) return close();
    if (closed) return tellUse();
    // A browser cannot send headers with a socket, so the key goes here.
    const opened = new WebSocket(ADDRESS, ["realtime", `openai-insecure-api-key.${value}`]);
    socket = opened;
    opened.onopen = () => {
      for (const { message, bytes: size } of waiting.splice(0)) {
        opened.send(message);
        bytes += size;
      }
    };
    opened.onmessage = ({ data }) => {
      const event = JSON.parse(String(data)) as Event;
      if (event.type === "conversation.item.input_audio_transcription.completed") {
        tellUse(event.usage?.seconds);
        opened.close();
      }
      if (event.type !== "conversation.item.input_audio_transcription.delta" || closed) return;
      text += event.delta ?? "";
      onText(text);
    };
    opened.onclose = () => {
      close();
      tellUse();
    };
  }, close);
  return {
    finish() {
      stopListening();
      if (closed || finished) return;
      finished = true;
      send({ type: "input_audio_buffer.commit" });
      setTimeout(() => socket?.close(), LAST_WORD);
    },
    close,
  };
}
