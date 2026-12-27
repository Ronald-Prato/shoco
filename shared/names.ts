/** The same thing, or person, is typed or dictated in more than one way. */
export function nameKey(name: string): string {
  const plain = name.normalize("NFD").replace(/\p{M}/gu, "");
  return plain.toLowerCase().replace(/\s+/g, " ").trim();
}
