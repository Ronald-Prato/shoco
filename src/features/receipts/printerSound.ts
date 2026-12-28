/** The sound of the printer in a browser. printerSound.native.ts has the one of the phone. */
import { Asset } from "expo-asset";
import printer from "../../../assets/sounds/printer.wav";
import { printerIsHeard } from "./printerSetting";
import type { PrintRun } from "./printRun";
import { mixTrack, RATE, samplesOf } from "./printTrack";

let context: AudioContext | undefined;
let clips: Promise<Int16Array> | undefined;

async function loadClips() {
  const response = await fetch(Asset.fromModule(printer).uri);
  if (!response.ok) throw new Error(`The sound answered ${response.status}`);
  return samplesOf(await response.arrayBuffer());
}

/** Call it while a finger is on the button: browsers only let that start a sound. */
export function wakePrinter(): void {
  if (!printerIsHeard()) return;
  try {
    context ??= new AudioContext();
    context.resume().catch(() => {});
    clips ??= loadClips();
    clips.catch(() => (clips = undefined));
  } catch (error) {
    console.warn("The printer has no sound", error);
  }
}

/**
 * Starts the sound of a receipt, and says so when it is heard. Without one, because it is off or
 * the page was opened by its address, it says so at once. Gives how to stop it.
 */
export async function playPrinter(run: PrintRun): Promise<() => void> {
  const silent = () => {};
  if (!context || !clips || !printerIsHeard()) return silent;
  const samples = await clips;
  if (context.state !== "running") return silent;
  const track = mixTrack(run, samples);
  const buffer = context.createBuffer(1, track.length, RATE);
  buffer.getChannelData(0).set(Float32Array.from(track, (sample) => sample / 32768));
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  // It rests until the next receipt, so the page does not keep the speaker busy.
  source.onended = () => void context?.suspend().catch(() => {});
  source.start();
  // Wireless headphones are late, and the paper waits for them.
  const late = Math.min(0.3, context.outputLatency || 0);
  await new Promise((done) => setTimeout(done, late * 1000));
  return () => source.stop();
}
