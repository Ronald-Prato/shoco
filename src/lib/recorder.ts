/** The microphone of the browser. */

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

/** The first one is what Chrome, Edge and Firefox make. Safari makes the second. */
const TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];

/** Runs apart from the page, on the thread of the sound. It leaves its output silent. */
const TAP = `registerProcessor("tap", class extends AudioWorkletProcessor {
  step = sampleRate / 24000;
  position = 0;
  sum = 0;
  count = 0;
  sound = new Int16Array(2400);
  length = 0;
  process([[channel]]) {
    for (const sample of channel ?? []) {
      this.sum += sample;
      this.count++;
      this.position++;
      if (this.position < this.step) continue;
      const value = Math.max(-1, Math.min(1, this.sum / this.count)) * 32767;
      this.sum = this.count = 0;
      while (this.position >= this.step) {
        this.position -= this.step;
        this.sound[this.length++] = value;
        if (this.length < this.sound.length) continue;
        this.port.postMessage(this.sound.slice().buffer);
        this.length = 0;
      }
    }
    return true;
  }
})`;

async function openMicrophone(): Promise<MediaStream> {
  // Also absent on a page without HTTPS.
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    throw new MicrophoneError("unsupported");
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
    });
  } catch (error) {
    const name = error instanceof DOMException ? error.name : "";
    throw new MicrophoneError(
      name === "NotAllowedError" || name === "SecurityError" ? "blocked" : "missing",
    );
  }
}

/** Asks for the microphone if needed, and starts at once. Call it right after a press. */
export async function startRecorder(): Promise<Recorder> {
  const stream = await openMicrophone();
  const audio = new AudioContext();
  const release = () => {
    // The browser shows that the microphone is on until its tracks stop.
    for (const track of stream.getTracks()) track.stop();
    void audio.close().catch(() => {});
  };
  const type = TYPES.find((candidate) => MediaRecorder.isTypeSupported(candidate));
  if (!type) {
    release();
    throw new MicrophoneError("unsupported");
  }
  const analyser = audio.createAnalyser();
  analyser.fftSize = 512;
  const source = audio.createMediaStreamSource(stream);
  source.connect(analyser);
  const samples = new Float32Array(analyser.fftSize);

  // Plenty for a voice: two minutes are less than one megabyte.
  const recorder = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 48_000 });
  const parts: Blob[] = [];
  recorder.ondataavailable = ({ data }) => void parts.push(data);
  const stopped = new Promise<void>((done) => {
    recorder.onstop = () => done();
  });
  recorder.start();
  const finish = async () => {
    if (recorder.state !== "inactive") recorder.stop();
    await stopped;
    release();
  };
  return {
    async stop() {
      await finish();
      const blob = new Blob(parts, { type });
      return { bytes: await blob.arrayBuffer(), type: type.split(";")[0]! };
    },
    cancel: () => void finish(),
    level() {
      analyser.getFloatTimeDomainData(samples);
      const power = samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length;
      // A normal voice is around 0.1, and it should fill most of the scale.
      return Math.min(1, Math.sqrt(power) * 6);
    },
    listen(onSound) {
      let tap: AudioWorkletNode | null = null;
      let over = false;
      const address = URL.createObjectURL(new Blob([TAP], { type: "text/javascript" }));
      // Without it there is only no live text, so it says nothing if it fails.
      void (async () => {
        try {
          await audio.audioWorklet.addModule(address);
          if (over) return;
          tap = new AudioWorkletNode(audio, "tap");
          tap.port.onmessage = ({ data }) => onSound(data as ArrayBuffer);
          source.connect(tap);
          // Some browsers only run what leads to the speakers.
          tap.connect(audio.destination);
        } catch {
          // The browser cannot do it, or the recording is over.
        } finally {
          URL.revokeObjectURL(address);
        }
      })();
      return () => {
        over = true;
        if (tap) tap.port.onmessage = null;
        tap?.disconnect();
      };
    },
  };
}
