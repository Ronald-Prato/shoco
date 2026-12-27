import { getRandomBytes, randomUUID } from "expo-crypto";

/** An id made on the device, so the backend can recognise a repeated request. */
export const newKey = (): string => randomUUID();

/** The secret part of a public link: 192 random bits. */
export function newToken(): string {
  return btoa(String.fromCharCode(...getRandomBytes(24)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}
