/** An id made on the device, so the backend can recognise a repeated request. */
export function newKey(): string {
  return crypto.randomUUID();
}

/** The secret part of a public link: 192 random bits. */
export function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}
