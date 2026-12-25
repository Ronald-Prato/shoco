/** Checks and cleans what the client sends. The validators guard shapes; this guards values. */
import { isIsoDate } from "../../shared/dates";
import { isHexColor } from "../../shared/invoice/color";
import type { Branding, ClientSnapshot, Issuer, Line } from "../../shared/invoice/model";
import { withinLimit } from "../../shared/invoice/totals";
import { BPS_SCALE, MAX_CENTS, QUANTITY_SCALE } from "../../shared/money";
import { fail } from "./errors";

const SHORT = 160;
const LONG = 2000;
const MAX_LINES = 100;

export function text(value: string, field: string, max = SHORT): string {
  const trimmed = value.trim();
  if (trimmed.length > max) fail("invalidInput", field);
  return trimmed;
}

export function required(value: string, field: string, max = SHORT): string {
  return text(value, field, max) || fail("invalidInput", field);
}

export function optional(
  value: string | undefined,
  field: string,
  max = SHORT,
): string | undefined {
  return value === undefined ? undefined : text(value, field, max) || undefined;
}

export function longText(value: string | undefined, field: string): string | undefined {
  return optional(value, field, LONG);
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

export function issuer(value: Issuer): Issuer {
  return {
    legalName: required(value.legalName, "legalName"),
    tradeName: optional(value.tradeName, "tradeName"),
    address: required(value.address, "address", 400),
    persoonsnummer: required(value.persoonsnummer, "persoonsnummer", 40),
    kvkNumber: optional(value.kvkNumber, "kvkNumber", 40),
    email: optional(value.email, "email"),
    phone: optional(value.phone, "phone", 40),
    website: optional(value.website, "website"),
  };
}

export function client(value: ClientSnapshot): ClientSnapshot {
  return {
    name: required(value.name, "name"),
    address: text(value.address, "address", 400),
    email: optional(value.email, "email"),
    phone: optional(value.phone, "phone", 40),
    taxId: optional(value.taxId, "taxId", 40),
  };
}

export function branding(value: Branding): Branding {
  if (!isHexColor(value.accent)) fail("invalidInput", "accent");
  return value;
}

export function lines(value: Line[]): Line[] {
  if (value.length > MAX_LINES) fail("invalidInput", "lines");
  const lines = value.map((line) => ({
    description: text(line.description, "description", 600),
    quantityMilli: integer(line.quantityMilli, "quantity", 0, 1_000_000 * QUANTITY_SCALE),
    unitPriceCents: integer(line.unitPriceCents, "unitPrice", 0, MAX_CENTS),
    taxCategory: line.taxCategory,
  }));
  if (!withinLimit(lines)) fail("invalidInput", "amount");
  return lines;
}

export function discount(value: number): number {
  return integer(value, "discount", 0, BPS_SCALE);
}

/** Between 1 and 5 florins to the dollar, in ten-thousandths. */
export function usdRate(value: number): number {
  return integer(value, "usdRate", 10_000, 50_000);
}

export function clientKey(value: string): string {
  if (!/^[A-Za-z0-9-]{16,64}$/.test(value)) fail("invalidInput", "key");
  return value;
}
