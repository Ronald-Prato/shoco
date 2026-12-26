/** Bump when the terms change in substance: users are asked to accept them again. */
export const TERMS_VERSION = "2026-12-26";

/**
 * Who offers the service. Article 5 of the ordinance on electronic contracts
 * (AB 2020 no. 157) asks for all of it. Fill it in before a public launch.
 */
export const OPERATOR = {
  name: "[legal name of the operator]",
  address: "[registered address, Aruba]",
  tradeRegister: "[number and date of registration at the Chamber of Commerce]",
  email: "[contact email]",
} as const;

/** Turn on once an Aruban lawyer has approved the texts. Until then the pages say so. */
export const LEGAL_REVIEWED = false;
