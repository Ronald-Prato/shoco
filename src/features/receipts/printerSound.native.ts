/** The sound of the printer on a phone, which plays files. */
import { Asset } from "expo-asset";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import { File, Paths } from "expo-file-system";
import printer from "../../../assets/sounds/printer.wav";
import { printerIsHeard } from "./printerSetting";
import type { PrintRun } from "./printRun";
import { mixTrack, samplesOf, wavOf } from "./printTrack";

let clips: Promise<Int16Array> | undefined;

async function loadClips() {
  const { localUri, uri } = await Asset.fromModule(printer).downloadAsync();
  return samplesOf(await new File(localUri ?? uri).arrayBuffer());
}

/** Gets everything ready while the receipt is being saved. */
export function wakePrinter(): void {
  if (!printerIsHeard()) return;
  clips ??= loadClips();
  clips.catch(() => (clips = undefined));
}

/** Starts the sound of a receipt, and says so when it is heard. Gives how to stop it. */
export async function playPrinter(run: PrintRun): Promise<() => void> {
  if (!clips || !printerIsHeard()) return () => {};
  const track = wavOf(mixTrack(run, await clips));
  // A phone on silent stays silent, and music goes on.
  await setAudioModeAsync({
    allowsRecording: false,
    playsInSilentMode: false,
    interruptionMode: "mixWithOthers",
  });
  const file = new File(Paths.cache, "printer-run.wav");
  file.create({ overwrite: true });
  file.write(track);
  const player = createAudioPlayer({ uri: file.uri }, { updateInterval: 50 });
  let over = false;
  const stop = () => {
    if (over) return;
    over = true;
    player.release();
  };
  await new Promise<void>((heard) => {
    player.addListener("playbackStatusUpdate", ({ playing, didJustFinish }) => {
      if (playing) heard();
      if (didJustFinish) stop();
    });
    player.play();
  });
  return stop;
}
