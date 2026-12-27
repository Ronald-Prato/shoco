/** The microphone of the phone. recorder.ts has the one of the browser. */
import {
  AudioModule,
  type AudioStreamBuffer,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from "expo-audio";
import { File } from "expo-file-system";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { Keyboard } from "react-native";

export type Recording = { bytes: ArrayBuffer; type: string };
export type MicrophoneProblem = "blocked" | "missing" | "unsupported";
export class MicrophoneError extends Error {
  constructor(readonly problem: MicrophoneProblem) {
    super(problem);
  }
}

export type Recorder = {
  /** Ends the recording and gives what was said. */
  stop: () => Promise<Recording>;
  /** Throws the recording away. */
  cancel: () => void;
  /** How loud it is right now, from 0 to 1. */
  level: () => number;
  /** Gives the sound as it comes in: 24,000 samples of 16 bits a second. Returns how to stop. */
  listen: (onSound: (sound: ArrayBuffer) => void) => () => void;
};

const RATE = 24_000;
/** Plenty for a voice: two minutes are less than one megabyte. */
const VOICE = {
  ...RecordingPresets.HIGH_QUALITY!,
  ...RecordingPresets.HIGH_QUALITY!.android,
  extension: ".m4a",
  sampleRate: 44_100,
  numberOfChannels: 1,
  bitRate: 48_000,
  isMeteringEnabled: true,
};

/** The phone may give more samples than asked for: it takes the average of those that are left over. */
export function toRate(sound: ArrayBuffer, rate: number): ArrayBuffer {
  if (rate === RATE) return sound;
  const samples = new Int16Array(sound);
  const step = rate / RATE;
  const result = new Int16Array(Math.floor(samples.length / step));
  for (let index = 0; index < result.length; index++) {
    const from = Math.floor(index * step);
    const to = Math.max(from + 1, Math.floor((index + 1) * step));
    let sum = 0;
    for (let place = from; place < to; place++) sum += samples[place]!;
    result[index] = sum / (to - from);
  }
  return result.buffer;
}

// They are part of the native module, where ESLint cannot see them.
// eslint-disable-next-line import/namespace
const { AudioRecorder, AudioStream } = AudioModule;
/** Without it the screen turns off during a long note, and the microphone with it. */
const AWAKE = "voice-note";

/** Asks for the microphone if needed, and starts at once. The keyboard makes room for the paper. */
export async function startRecorder(): Promise<Recorder> {
  Keyboard.dismiss();
  const { granted } = await requestRecordingPermissionsAsync();
  if (!granted) throw new MicrophoneError("blocked");
  await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
  const recorder = new AudioRecorder(VOICE);
  try {
    await recorder.prepareToRecordAsync();
    recorder.record();
    void activateKeepAwakeAsync(AWAKE).catch(() => {});
  } catch (error) {
    console.warn("The microphone did not start", error);
    recorder.release();
    throw new MicrophoneError("missing");
  }

  let ended = false;
  /** Gives the file with the recording. */
  const finish = async (): Promise<File | null> => {
    if (ended) return null;
    ended = true;
    try {
      await recorder.stop();
      return recorder.uri ? new File(recorder.uri) : null;
    } finally {
      recorder.release();
      void deactivateKeepAwake(AWAKE).catch(() => {});
      void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    }
  };
  return {
    async stop() {
      const file = await finish();
      if (!file) throw new MicrophoneError("missing");
      const bytes = await file.arrayBuffer();
      file.delete();
      return { bytes, type: "audio/mp4" };
    },
    cancel: () =>
      void finish()
        .then((file) => file?.delete())
        .catch(() => {}),
    level() {
      if (ended) return 0;
      const { metering } = recorder.getStatus();
      // In decibels below the loudest. A normal voice should fill most of the scale.
      return metering === undefined ? 0 : Math.min(1, 10 ** (metering / 20) * 2.5);
    },
    listen(onSound) {
      // A second ear on the same microphone. Without it there is only no live text.
      const stream = new AudioStream({
        sampleRate: RATE,
        channels: 1,
        encoding: "int16",
      });
      const heard = stream.addListener("audioStreamBuffer", (buffer: AudioStreamBuffer) =>
        onSound(toRate(buffer.data, buffer.sampleRate)),
      );
      let over = false;
      stream.start().catch((error: unknown) => console.warn("There is no live text", error));
      return () => {
        if (over) return;
        over = true;
        heard.remove();
        stream.stop();
        stream.release();
      };
    },
  };
}
