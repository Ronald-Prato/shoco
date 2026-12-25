/** An id made on the device, so the backend can recognise a repeated request. */
export function newKey(): string {
  return crypto.randomUUID();
}
