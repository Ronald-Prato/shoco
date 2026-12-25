/** A string is a paragraph, a list of strings is a bulleted list. */
export type LegalSection = { title: string; body: readonly (string | readonly string[])[] };
export type LegalText = { title: string; intro: string; sections: readonly LegalSection[] };
