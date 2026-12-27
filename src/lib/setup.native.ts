/** What the app takes for granted in a browser, before anything else runs. */
import { Blob } from "expo-blob";
import { getRandomValues } from "expo-crypto";

// The one in React Native cannot hold bytes, and every file the app makes is one.
globalThis.Blob = Blob as unknown as typeof globalThis.Blob;
// Convex names its sessions with it.
globalThis.crypto ??= {} as Crypto;
globalThis.crypto.getRandomValues ??= getRandomValues as Crypto["getRandomValues"];
