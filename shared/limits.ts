/** The longest text each field takes. The forms stop there and the backend checks it. */
export const LIMITS = {
  name: 160,
  address: 400,
  /** Tax and trade register numbers. */
  registration: 40,
  email: 160,
  phone: 40,
  website: 160,
  reference: 160,
  description: 600,
  creditReason: 400,
  /** Notes and payment details. */
  text: 2000,
  footer: 240,
  prefix: 12,
  /** Lines of one document. */
  lines: 100,
} as const;
