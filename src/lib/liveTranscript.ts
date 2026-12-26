/** What is being said, while it is being said. The recording is still the one that counts. */
import type { Recorder } from "./recorder";

const ADDRESS = "wss://api.openai.com/v1/realtime?intent=transcription";

export type LiveTranscript = {
  /** Nothing more will be said: it asks for the last words. */
  finish: () => void;
  close: () => void;
};

const base64 = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)));

/** Calls back with everything said so far. If it cannot connect, it never calls. */
export function transcribeLive(
  recorder: Recorder,
  /** A key that lasts for seconds, or null if there is no live text. */
  secret: Promise<string | null>,
  onText: (text: string) => void,
): LiveTranscript {
  // What is said before it connects waits here, so the first words are not lost.
  const waiting: string[] = [];
  let socket: WebSocket | null = null;
  let closed = false;
  let text = "";
  const send = (event: object) => {
    const message = JSON.stringify(event);
    if (socket?.readyState === WebSocket.OPEN) socket.send(message);
    else waiting.push(message);
  };
  const stopListening = recorder.listen((sound) =>
    send({ type: "input_audio_buffer.append", audio: base64(sound) }),
  );
  const close = () => {
    closed = true;
    stopListening();
    waiting.length = 0;
    socket?.close();
  };
  secret.then((value) => {
    if (closed) return;
    if (!value) return close();
    // A browser cannot send headers with a socket, so the key goes here.
    const opened = new WebSocket(ADDRESS, ["realtime", `openai-insecure-api-key.${value}`]);
    socket = opened;
    opened.onopen = () => {
      for (const message of waiting.splice(0)) opened.send(message);
    };
    opened.onmessage = ({ data }) => {
      const event = JSON.parse(String(data)) as { type: string; delta?: string };
      if (event.type !== "conversation.item.input_audio_transcription.delta" || closed) return;
      text += event.delta ?? "";
      onText(text);
    };
    opened.onclose = close;
  }, close);
  return {
    finish() {
      stopListening();
      if (!closed) send({ type: "input_audio_buffer.commit" });
    },
    close,
  };
}
