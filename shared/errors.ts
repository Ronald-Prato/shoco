export const APP_ERROR_CODES = [
  "signedOut",
  "noCompany",
  "companyExists",
  "termsRequired",
  "notFound",
  "invalidInput",
  "notDraft",
  "draftChanged",
  "notIssued",
  "incomplete",
  "creditTooLarge",
  "creditCategory",
  "totalTooLarge",
  "paymentTooLarge",
  "refundedPayment",
  "tooManyPayments",
  "numberTaken",
  "invalidImage",
  "tooFast",
  "testSignInDisabled",
] as const;

export type AppErrorCode = (typeof APP_ERROR_CODES)[number];
