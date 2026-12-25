/** The tax office gives every business a number of seven or eight digits. */
export function isPersoonsnummer(text: string): boolean {
  return /^\d{7,8}$/.test(text.trim());
}

/** Letters of any language, because names and domains may have accents. */
const WORD = String.raw`[\p{L}\p{M}\p{N}!#$%&'*+/=?^_\x60{|}~-]+`;
const LABEL = String.raw`[\p{L}\p{N}](?:[\p{L}\p{M}\p{N}-]{0,61}[\p{L}\p{M}\p{N}])?`;
const TOP_LEVEL = String.raw`(?:\p{L}[\p{L}\p{M}]+|xn--[a-z0-9-]*[a-z0-9])`;
const EMAIL = new RegExp(
  String.raw`^(?=[^@]{1,64}@)${WORD}(?:\.${WORD})*@(?:${LABEL}\.)+${TOP_LEVEL}$`,
  "iu",
);

/** Whether mail could be sent to it. Only a message that arrives proves that it exists. */
export function isEmail(text: string): boolean {
  return EMAIL.test(text.trim());
}
