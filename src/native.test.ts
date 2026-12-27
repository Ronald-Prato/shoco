/// <reference types="vite/types/importMeta.d.ts" />
import { expect, it } from "vitest";

/**
 * Metro looks for x.native.ts, x.ts and only then for x.native.tsx, so with another ending the
 * version for phones is never used, and nothing says so.
 */
it("gives both versions of a file the same ending", () => {
  const files = Object.keys(import.meta.glob("./**/*.{ts,tsx}"));
  const shadowed = files.filter((file) => {
    const [, name, ending] = /^(.*)\.native\.(tsx?)$/.exec(file) ?? [];
    return name && files.includes(`${name}.${ending === "ts" ? "tsx" : "ts"}`);
  });
  expect(files.length).toBeGreaterThan(100);
  expect(shadowed).toEqual([]);
});
