/**
 * What an Aruban invoice must contain: article 48(4) of the general tax
 * ordinance (AB 2004 no. 10) and impuesto.aw/administratieve-verplichtingen.
 *
 * The editor shows these findings and the backend refuses to issue on any blocker.
 */
import { addMonths, isIsoDate, monthOf } from "../dates";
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
  | "dueBeforeIssue"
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

export type Finding = {
  code: FindingCode;
  severity: "blocker" | "warning";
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
  const block = (code: FindingCode, line?: number) =>
    findings.push({ code, severity: "blocker", ...(line === undefined ? {} : { line }) });
  const warn = (code: FindingCode) => findings.push({ code, severity: "warning" });

  if (isBlank(document.issuer.legalName)) block("issuerName");
  if (isBlank(document.issuer.address)) block("issuerAddress");
  if (isBlank(document.issuer.persoonsnummer)) block("issuerPersoonsnummer");
  if (isBlank(document.client.name)) block("clientName");
  else if (isBlank(document.client.address)) block("clientAddress");

  const issueDateValid = isIsoDate(document.issueDate);
  const supplyDateValid = isIsoDate(document.supplyDate);
  if (!issueDateValid) block("issueDate");
  else if (context.today && document.issueDate > context.today) block("futureIssueDate");
  else if (context.creditedIssueDate && document.issueDate < context.creditedIssueDate)
    block("creditBeforeInvoice");
  if (!supplyDateValid) block("supplyDate");
  if (document.dueDate && document.dueDate < document.issueDate) block("dueBeforeIssue");
  if (document.prepaidDate && document.prepaidDate > document.issueDate) block("prepaidAfterIssue");

  if (document.lines.length === 0) block("noLines");
  document.lines.forEach((line, index) => {
    if (isBlank(line.description)) block("lineDescription", index);
    if (line.quantityMilli <= 0) block("lineQuantity", index);
    if (line.unpriced) block("linePrice", index);
  });
  const hasAmount = document.lines.some(
    (line) => lineTotal(line.quantityMilli, line.unitPriceCents) > 0,
  );
  if (document.lines.length > 0 && (!hasAmount || document.totals.totalCents <= 0))
    block("zeroTotal");
  if (document.kind === "credit" && isBlank(document.creditReason)) block("creditReason");

  // The PDF would show question marks, and an issued document cannot be corrected.
  const checkText = (texts: readonly (string | undefined)[], line?: number) => {
    const found = unprintable(texts.filter(Boolean).join("\n"), document.branding.font);
    if (found.length > 0) {
      findings.push({ code: "unprintable", severity: "blocker", line, detail: found.join(" ") });
    }
  };
  document.lines.forEach((line, index) => checkText([line.description], index));
  checkText([
    ...Object.values(document.issuer),
    ...Object.values(document.client),
    document.number,
    document.creditOfNumber,
    document.reference,
    document.notes,
    document.paymentInstructions,
    document.footer,
    document.creditReason,
  ]);

  if (document.kind === "invoice" && issueDateValid && supplyDateValid) {
    const latest = `${addMonths(monthOf(document.supplyDate), 1)}-15`;
    if (document.issueDate > latest) warn("lateInvoice");
  }
  if (issueDateValid && context.lastIssueDate && document.issueDate < context.lastIssueDate) {
    warn("datedBeforeLast");
  }
  return findings;
}

export function blockers(findings: readonly Finding[]): Finding[] {
  return findings.filter((finding) => finding.severity === "blocker");
}
