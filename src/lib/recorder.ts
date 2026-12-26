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
};

/** The first one is what Chrome, Edge and Firefox make. Safari makes the second. */
const TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];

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
  audio.createMediaStreamSource(stream).connect(analyser);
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
  };
}
