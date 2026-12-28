/** Puts the pieces of the sound where the plan says, so that it fits every receipt. */
import { BLADE, CUT, GRAPHIC, LINES, RATE } from "./printClips";
import { LINE_SECONDS, type PrintRun } from "./printRun";

export { RATE };

const HEADER = 44;

/** The samples of a WAV file of 16 bits. Its header says where they are. */
export function samplesOf(file: ArrayBuffer): Int16Array {
  const view = new DataView(file);
  let place = 12;
  // "data", as a number.
  while (view.getUint32(place) !== 0x64617461) place += 8 + view.getUint32(place + 4, true);
  return new Int16Array(file.slice(place + 8, place + 8 + view.getUint32(place + 4, true)));
}

export function mixTrack({ feeds, cut, seconds }: PrintRun, clips: Int16Array): Int16Array {
  const track = new Int16Array(Math.ceil((seconds + 0.2) * RATE));
  /** With a `pace` below one it lasts longer, and sounds lower. */
  const put = ([from, to]: readonly [number, number], at: number, pace = 1) => {
    const start = Math.round(at * RATE);
    const length = Math.min(Math.floor((to - from - 1) / pace), track.length - start);
    for (let index = 0; index < length; index++) {
      const place = from + index * pace;
      const before = Math.floor(place);
      const sample = clips[before]! + (clips[before + 1]! - clips[before]!) * (place - before);
      const sum = track[start + index]! + sample;
      track[start + index] = Math.max(-32768, Math.min(32767, sum));
    }
  };
  feeds.forEach(({ start, end, graphic }, index) => {
    if (graphic) put(GRAPHIC, start);
    else put(LINES[index % LINES.length]!, start, LINE_SECONDS / (end - start));
  });
  put(CUT, cut - BLADE);
  return track;
}

/** As a file, for a player that only takes those. */
export function wavOf(track: Int16Array): Uint8Array {
  const file = new Uint8Array(HEADER + track.byteLength);
  const view = new DataView(file.buffer);
  const text = (place: number, letters: string) =>
    [...letters].forEach((letter, index) => view.setUint8(place + index, letter.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, file.length - 8, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, track.byteLength, true);
  file.set(new Uint8Array(track.buffer), HEADER);
  return file;
}
