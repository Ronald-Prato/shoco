/**
 * What an Aruban invoice must contain: article 48(4) of the general tax
 * ordinance (AB 2004 no. 10) and impuesto.aw/administratieve-verplichtingen.
 *
 * The editor shows these findings and the backend refuses to issue on any blocker.
 */
import { addMonths, isIsoDate, monthOf } from "../dates";
import { isPersoonsnummer } from "../identity";
import { lineTotal } from "../money";
import type { InvoiceDocument } from "./model";
import { isBlank, unprintable } from "./text";

export type FindingCode =
  | "issuerName"
  | "issuerAddress"
  | "issuerPersoonsnummer"
  | "clientName"
  | "clientAddress"
  | "issueDate"
  | "futureIssueDate"
  | "supplyDate"
  | "invalidDate"
  | "dueBeforeIssue"
  | "prepaidDate"
  | "prepaidAfterIssue"
  | "noLines"
  | "lineDescription"
  | "lineQuantity"
  | "linePrice"
  | "zeroTotal"
  | "creditReason"
  | "creditBeforeInvoice"
  | "unprintable"
  | "lateInvoice"
  | "datedBeforeLast";

/** Where something has to be corrected. "issuer", "footer" and "number" are in the settings. */
export type FindingField =
  | "issuer"
  | "client"
  | "issueDate"
  | "supplyDate"
  | "dueDate"
  | "prepaidDate"
  | "lines"
  | "description"
  | "quantity"
  | "unitPrice"
  | "creditReason"
  | "reference"
  | "notes"
  | "paymentInstructions"
  | "footer"
  | "number";

export type Finding = {
  code: FindingCode;
  severity: "blocker" | "warning";
  field: FindingField;
  /** From zero, for a field of a line. */
  line?: number;
  /** With "unprintable": the characters. */
  detail?: string;
};

export function checkDocument(
  document: InvoiceDocument,
  context: {
    today?: string;
    lastIssueDate?: string;
    /** When the invoice that a credit note corrects was issued. */
    creditedIssueDate?: string;
  } = {},
): Finding[] {
  const findings: Finding[] = [];
  const block = (code: FindingCode, field: FindingField, line?: number) =>
    findings.push({ code, severity: "blocker", field, ...(line === undefined ? {} : { line }) });
  const warn = (code: FindingCode) =>
    findings.push({ code, severity: "warning", field: "issueDate" });

  if (isBlank(document.issuer.legalName)) block("issuerName", "issuer");
  if (isBlank(document.issuer.address)) block("issuerAddress", "issuer");
  if (!isPersoonsnummer(document.issuer.persoonsnummer)) block("issuerPersoonsnummer", "issuer");
  if (isBlank(document.client.name)) block("clientName", "client");
  else if (isBlank(document.client.address)) block("clientAddress", "client");

  const issueDateValid = isIsoDate(document.issueDate);
  const supplyDateValid = isIsoDate(document.supplyDate);
  const dueDateValid = !document.dueDate || isIsoDate(document.dueDate);
  const prepaidDateValid = !document.prepaidDate || isIsoDate(document.prepaidDate);
  if (!issueDateValid) block(document.issueDate ? "invalidDate" : "issueDate", "issueDate");
  else if (context.today && document.issueDate > context.today)
    block("futureIssueDate", "issueDate");
  else if (context.creditedIssueDate && document.issueDate < context.creditedIssueDate)
    block("creditBeforeInvoice", "issueDate");
  if (!supplyDateValid) block(document.supplyDate ? "invalidDate" : "supplyDate", "supplyDate");
  if (!dueDateValid) block("invalidDate", "dueDate");
  else if (issueDateValid && document.dueDate && document.dueDate < document.issueDate)
    block("dueBeforeIssue", "dueDate");
  if (document.prepaidDate === "") block("prepaidDate", "prepaidDate");
  else if (!prepaidDateValid) block("invalidDate", "prepaidDate");
  else if (issueDateValid && document.prepaidDate && document.prepaidDate > document.issueDate)
    block("prepaidAfterIssue", "prepaidDate");

  if (document.lines.length === 0) block("noLines", "lines");
  document.lines.forEach((line, index) => {
    if (isBlank(line.description)) block("lineDescription", "description", index);
    if (line.quantityMilli <= 0) block("lineQuantity", "quantity", index);
    if (line.unpriced) block("linePrice", "unitPrice", index);
  });
  const hasAmount = document.lines.some(
    (line) => lineTotal(line.quantityMilli, line.unitPriceCents) > 0,
  );
  if (document.lines.length > 0 && (!hasAmount || document.totals.totalCents <= 0))
    block("zeroTotal", "lines");
  if (document.kind === "credit" && isBlank(document.creditReason))
    block("creditReason", "creditReason");

  // The PDF would show question marks, and an issued document cannot be corrected.
  const checkText = (
    field: FindingField,
    texts: readonly (string | undefined)[],
    line?: number,
  ) => {
    const found = unprintable(texts.filter(Boolean).join("\n"), document.branding.font);
    if (found.length === 0) return;
    const place = line === undefined ? { field } : { field, line };
    findings.push({ code: "unprintable", severity: "blocker", ...place, detail: found.join(" ") });
  };
  document.lines.forEach((line, index) => checkText("description", [line.description], index));
  checkText("issuer", Object.values(document.issuer));
  checkText("client", Object.values(document.client));
  checkText("number", [document.number, document.creditOfNumber]);
  checkText("reference", [document.reference]);
  checkText("notes", [document.notes]);
  checkText("paymentInstructions", [document.paymentInstructions]);
  checkText("footer", [document.footer]);
  checkText("creditReason", [document.creditReason]);

  if (document.kind === "invoice" && issueDateValid && supplyDateValid) {
    const latest = `${addMonths(monthOf(document.supplyDate), 1)}-15`;
    if (document.issueDate > latest) warn("lateInvoice");
  }
  if (issueDateValid && context.lastIssueDate && document.issueDate < context.lastIssueDate) {
    warn("datedBeforeLast");
  }
  return findings;
}

/**
 * Whether an issued invoice is wrong about when it was first paid. One paid before its
 * date has to show that day, and there is room for one: the earliest.
 */
export function misstatesAdvance(
  { issueDate, prepaidDate }: Pick<InvoiceDocument, "issueDate" | "prepaidDate">,
  firstPaidOn: string,
): boolean {
  return firstPaidOn !== prepaidDate && (Boolean(prepaidDate) || firstPaidOn < issueDate);
}

/** When the copy of an invoice is due if it is dated `issueDate`: never before that. */
export function dueDateFrom(issueDate: string, dueDate: string | undefined): string | undefined {
  return dueDate && dueDate < issueDate ? issueDate : dueDate;
}

export function blockers(findings: readonly Finding[]): Finding[] {
  return findings.filter((finding) => finding.severity === "blocker");
}
