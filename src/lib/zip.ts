import { Zip, ZipDeflate, ZipPassThrough } from "fflate";

const FLUSH_BYTES = 8_000_000;

/**
 * Builds a ZIP piece by piece. Finished pieces move into Blobs, which browsers may
 * keep on disk, so an archive of thousands of files does not have to fit in memory.
 */
export function createZip() {
  const parts: Blob[] = [];
  let waiting: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  const flush = () => {
    parts.push(new Blob(waiting));
    waiting = [];
    size = 0;
  };
  const zip = new Zip((error, chunk) => {
    if (error) throw error;
    waiting.push(chunk as Uint8Array<ArrayBuffer>);
    size += chunk.length;
    if (size > FLUSH_BYTES) flush();
  });
  return {
    add(name: string, bytes: Uint8Array, { compressed = false } = {}) {
      const file = compressed ? new ZipPassThrough(name) : new ZipDeflate(name);
      zip.add(file);
      file.push(bytes, true);
    },
    finish(): Blob {
      zip.end();
      flush();
      return new Blob(parts, { type: "application/zip" });
    },
  };
}
