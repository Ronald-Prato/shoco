import type { ClientSnapshot } from "@shared/invoice/model";

/** In one line, what tells a client from another with the same name. It may be nothing. */
export const contactOf = ({ address, phone, email }: ClientSnapshot): string =>
  address.replace(/\s*\n\s*/g, ", ") || phone || email || "";
