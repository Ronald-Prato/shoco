/** The tax office gives every business a number of seven or eight digits. */
export function isPersoonsnummer(text: string): boolean {
  return /^\d{7,8}$/.test(text.trim());
}

/** Enough to catch a slip. Only a message that arrives proves that an address exists. */
export function isEmail(text: string): boolean {
  return /^[^\s@,;<>]+@[^\s@,;<>.]+(\.[^\s@,;<>.]+)+$/.test(text.trim());
}
