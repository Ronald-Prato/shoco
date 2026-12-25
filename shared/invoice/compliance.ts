/**
 * What an Aruban invoice must contain: article 48(4) of the general tax
 * ordinance (AB 2004 no. 10) and impuesto.aw/administratieve-verplichtingen.
 *
 * The editor shows these findings and the backend refuses to issue on any blocker.
 */
import { addMonths, isIsoDate, monthOf } from "../dates";
import { lineTotal } from "../money";
import type { InvoiceDocument } from "./model";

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
  | "noLines"
  | "lineDescription"
  | "lineQuantity"
  | "zeroTotal"
  | "creditReason"
  | "lateInvoice"
  | "datedBeforeLast";

export type Finding = { code: FindingCode; severity: "blocker" | "warning"; line?: number };

export function checkDocument(
  document: InvoiceDocument,
  context: { today?: string; lastIssueDate?: string } = {},
): Finding[] {
  const findings: Finding[] = [];
  const block = (code: FindingCode, line?: number) =>
    findings.push({ code, severity: "blocker", ...(line === undefined ? {} : { line }) });
  const warn = (code: FindingCode) => findings.push({ code, severity: "warning" });

  if (!document.issuer.legalName.trim()) block("issuerName");
  if (!document.issuer.address.trim()) block("issuerAddress");
  if (!document.issuer.persoonsnummer.trim()) block("issuerPersoonsnummer");
  if (!document.client.name.trim()) block("clientName");
  else if (!document.client.address.trim()) block("clientAddress");

  const issueDateValid = isIsoDate(document.issueDate);
  const supplyDateValid = isIsoDate(document.supplyDate);
  if (!issueDateValid) block("issueDate");
  else if (context.today && document.issueDate > context.today) block("futureIssueDate");
  if (!supplyDateValid) block("supplyDate");
  if (document.dueDate && document.dueDate < document.issueDate) block("dueBeforeIssue");

  if (document.lines.length === 0) block("noLines");
  document.lines.forEach((line, index) => {
    if (!line.description.trim()) block("lineDescription", index);
    if (line.quantityMilli <= 0) block("lineQuantity", index);
  });
  const hasAmount = document.lines.some(
    (line) => lineTotal(line.quantityMilli, line.unitPriceCents) > 0,
  );
  if (document.lines.length > 0 && (!hasAmount || document.totals.totalCents <= 0))
    block("zeroTotal");
  if (document.kind === "credit" && !document.creditReason?.trim()) block("creditReason");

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
