export const APP_ERROR_CODES = [
  "signedOut",
  "noCompany",
  "companyExists",
  "termsRequired",
  "notFound",
  "invalidInput",
  "notDraft",
  "notIssued",
  "incomplete",
  "creditTooLarge",
  "creditCategory",
  "paymentTooLarge",
  "numberTaken",
  "invalidImage",
  "tooFast",
  "testSignInDisabled",
] as const;

export type AppErrorCode = (typeof APP_ERROR_CODES)[number];
