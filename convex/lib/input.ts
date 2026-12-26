/** Checks and cleans what the client sends. The validators guard shapes; this guards values. */
import { applyChange, type Change } from "../../shared/changes";
import { isIsoDate } from "../../shared/dates";
import { isEmail, isPersoonsnummer } from "../../shared/identity";
import { isHexColor } from "../../shared/invoice/color";
import { LIMITS } from "../../shared/limits";
import type {
  Branding,
  ClientSnapshot,
  Issuer,
  Line,
  PaymentMethod,
} from "../../shared/invoice/model";
import { isBlank, unprintable } from "../../shared/invoice/text";
import type { ReceiptLine } from "../../shared/receipt/model";
import { isPrefix, withinLimit } from "../../shared/invoice/totals";
import { BPS_SCALE, MAX_CENTS, QUANTITY_SCALE } from "../../shared/money";
import { fail } from "./errors";

/** What is saved after a change made on values that may not be the newest any more. */
export function changed<Value extends object>(current: Value, change: Change<Value>): Value {
  const { value, conflicts } = applyChange(current, change);
  if (conflicts.length > 0) fail("changedElsewhere", conflicts.join(","));
  return value;
}

export function text(value: string, field: string, max: number): string {
  const trimmed = isBlank(value) ? "" : value.trim();
  if (trimmed.length > max) fail("invalidInput", field);
  return trimmed;
}

export function optional(
  value: string | undefined,
  field: string,
  max: number,
): string | undefined {
  return value === undefined ? undefined : text(value, field, max) || undefined;
}

/** Goes on every document from now on, so what the PDF cannot print is refused here. */
function printed(value: string, field: string, max: number): string {
  if (unprintable(value).length > 0) fail("invalidInput", field);
  return text(value, field, max);
}

export function required(value: string, field: string, max: number): string {
  return printed(value, field, max) || fail("invalidInput", field);
}

export function printedOptional(
  value: string | undefined,
  field: string,
  max: number,
): string | undefined {
  return value === undefined ? undefined : printed(value, field, max) || undefined;
}

export function prefix(value: string, field: string): string {
  const prefix = text(value, field, LIMITS.prefix);
  if (!isPrefix(prefix)) fail("invalidInput", field);
  return prefix;
}

export function integer(value: number, field: string, min: number, max: number): number {
  if (!Number.isSafeInteger(value) || value < min || value > max) fail("invalidInput", field);
  return value;
}

export function date(value: string, field: string): string {
  if (!isIsoDate(value)) fail("invalidInput", field);
  return value;
}

/** Drafts may have empty dates; documents may not (see compliance.ts). */
export function draftDate(value: string, field: string): string {
  return value === "" ? "" : date(value, field);
}

function persoonsnummer(value: string): string {
  return isPersoonsnummer(value) ? value.trim() : fail("invalidInput", "persoonsnummer");
}

function email(value: string | undefined): string | undefined {
  const address = printedOptional(value, "email", LIMITS.email);
  return !address || isEmail(address) ? address : fail("invalidInput", "email");
}

export function issuer(value: Issuer): Issuer {
  return {
    legalName: required(value.legalName, "legalName", LIMITS.name),
    tradeName: printedOptional(value.tradeName, "tradeName", LIMITS.name),
    address: required(value.address, "address", LIMITS.address),
    persoonsnummer: persoonsnummer(value.persoonsnummer),
    kvkNumber: printedOptional(value.kvkNumber, "kvkNumber", LIMITS.registration),
    email: email(value.email),
    phone: printedOptional(value.phone, "phone", LIMITS.phone),
    website: printedOptional(value.website, "website", LIMITS.website),
  };
}

export function client(value: ClientSnapshot): ClientSnapshot {
  return {
    name: required(value.name, "name", LIMITS.name),
    address: printed(value.address, "address", LIMITS.address),
    email: email(value.email),
    phone: printedOptional(value.phone, "phone", LIMITS.phone),
    taxId: printedOptional(value.taxId, "taxId", LIMITS.registration),
  };
}

export function branding(value: Branding): Branding {
  if (!isHexColor(value.accent)) fail("invalidInput", "accent");
  return value;
}

export function lines(value: Line[]): Line[] {
  if (value.length > LIMITS.lines) fail("invalidInput", "lines");
  const lines = value.map((line) => ({
    description: text(line.description, "description", LIMITS.description),
    quantityMilli: integer(line.quantityMilli, "quantity", 0, 1_000_000 * QUANTITY_SCALE),
    unitPriceCents: line.unpriced ? 0 : integer(line.unitPriceCents, "unitPrice", 0, MAX_CENTS),
    unpriced: line.unpriced,
    taxCategory: line.taxCategory,
  }));
  if (!withinLimit(lines)) fail("totalTooLarge");
  return lines;
}

/** Nothing can be corrected later, so every line has to be complete. */
export function receiptLines(value: ReceiptLine[]): ReceiptLine[] {
  if (value.length === 0 || value.length > LIMITS.lines) fail("invalidInput", "lines");
  return value.map((line) => ({
    description: required(line.description, "description", LIMITS.description),
    quantityMilli: integer(line.quantityMilli, "quantity", 1, 1_000_000 * QUANTITY_SCALE),
    unitPriceCents: integer(line.unitPriceCents, "unitPrice", 0, MAX_CENTS),
  }));
}

export function discount(value: number): number {
  return integer(value, "discount", 0, BPS_SCALE);
}

/** Money that came or went, up to today and to what is `left` to settle. */
export function payment(
  value: {
    requestId: string;
    amountCents: number;
    date: string;
    method: PaymentMethod;
    reference?: string;
  },
  { today, left }: { today: string; left: number },
) {
  const amountCents = integer(value.amountCents, "amount", 1, MAX_CENTS);
  if (date(value.date, "date") > today) fail("invalidInput", "date");
  if (amountCents > left) fail("paymentTooLarge");
  return {
    requestId: clientKey(value.requestId),
    amountCents,
    date: value.date,
    method: value.method,
    reference: optional(value.reference, "reference", LIMITS.reference),
  };
}

/** Between 1 and 5 florins to the dollar, in ten-thousandths. */
export function usdRate(value: number): number {
  return integer(value, "usdRate", 10_000, 50_000);
}

/** Long enough that nobody can guess it. */
export function shareToken(value: string): string {
  if (!/^[A-Za-z0-9_-]{32}$/.test(value)) fail("invalidInput", "token");
  return value;
}

export function clientKey(value: string): string {
  if (!/^[A-Za-z0-9-]{16,64}$/.test(value)) fail("invalidInput", "key");
  return value;
}
